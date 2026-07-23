import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { clearGuestUsageCache, prefetchGuestUsage } from '@/lib/guestQuotaCache';
import {
  captureAccountUpgradeSnapshot,
  finalizeExistingAccountLocalMerge,
  type AccountUpgradeSnapshot,
} from '@/lib/accountUpgradeData';
import { writeJourneyData } from '@/lib/localDataStore';
import { clearLocalDataScope, readOnboardingCompleted } from '@/lib/localDataScope';
import { oauthProviderQueryParams } from '@/lib/oauthOptions';
import { markOAuthCallbackHandled, waitForOAuthCallback } from '@/lib/oauthCallback';
import type { JourneyState } from '@/lib/journey/types';
import { identifyUser, resetAnalytics } from '@/lib/analytics';
import { ACCOUNT_DELETION_URL } from '@/constants/legalUrls';
import * as Sentry from '@sentry/react-native';

WebBrowser.maybeCompleteAuthSession();

type OAuthProvider = 'apple' | 'google';

export type AccountUpgradeResult =
  | { status: 'success' }
  | { status: 'cancelled' }
  | { status: 'existing-account'; provider: OAuthProvider };

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  // True when the session is an anonymous (guest) one, false for a real account.
  // `session`/`user` are truthy for BOTH — always use these to tell them apart.
  isGuest: boolean;
  isSignedIn: boolean;
  displayName: string | null;
  /** Keeps one continuous parchment handoff above OAuth, scope hydration, and routing. */
  authHandoff: boolean;
  beginAuthHandoff: () => void;
  completeAuthHandoff: () => void;
  signInWithApple: () => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  // Turn the current guest session into a real account (preserving their data),
  // or sign in normally if there's no guest session to upgrade.
  createAccount: (provider: OAuthProvider) => Promise<AccountUpgradeResult>;
  mergeGuestIntoExistingAccount: (provider: OAuthProvider) => Promise<boolean>;
  // Sign into an existing account WITHOUT merging guest data (it is discarded).
  signInToExistingAccount: (provider: OAuthProvider) => Promise<boolean>;
  signOut: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  // Returns false only when the user cancels Apple confirmation.
  deleteAccount: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Keep the instant-block quota cache valid: warm it for a guest, wipe it the
// moment they upgrade or sign out (so a real account is never falsely blocked).
function syncGuestQuotaCache(session: Session | null) {
  const user = session?.user;
  if (user?.is_anonymous) prefetchGuestUsage(user.id);
  else clearGuestUsageCache();
}

function deriveDisplayName(user: User | null): string | null {
  if (!user) return null;
  const meta = user.user_metadata ?? {};
  return (
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    user.email ||
    null
  );
}

async function clearLocalUserDataForAuthExit() {
  await import('@/lib/userDataSync')
    .then(({ clearLocalUserDataForSignOut }) => clearLocalUserDataForSignOut())
    .catch(() => {});
}

// Deletion wipes more than sign-out: it also clears the onboarding profile,
// streak, and sync marker so no personal data survives a "delete account".
async function clearLocalUserDataForDeletion(userId: string) {
  await import('@/lib/userDataSync')
    .then(({ clearLocalUserDataForAccountDeletion }) =>
      clearLocalUserDataForAccountDeletion(userId))
    .catch(() => {});
}

interface DeleteAccountResponse {
  success?: boolean;
  error?: string;
  code?: string;
}

function hasAppleIdentity(user: User): boolean {
  if (user.identities?.some(identity => identity.provider === 'apple')) return true;
  const provider = user.app_metadata?.provider;
  const providers = user.app_metadata?.providers;
  return provider === 'apple' || (Array.isArray(providers) && providers.includes('apple'));
}

interface MergeAccountResponse {
  success?: boolean;
  error?: string;
  targetUserId?: string;
  journey?: JourneyState;
}

function queryParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function authErrorCode(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : null;
}

function isExistingIdentityError(error: unknown): boolean {
  return authErrorCode(error) === 'identity_already_exists';
}

function oauthCallbackError(queryParams: Linking.QueryParams | null | undefined) {
  const code = queryParam(queryParams?.error_code);
  const description = queryParam(queryParams?.error_description);
  const error = queryParam(queryParams?.error);
  return {
    code,
    message: description ?? error ?? 'Sign-in failed. Please try again.',
  };
}

// Android's WebBrowser auth session is a JS polyfill that races the app becoming
// active against the callback deep link. On some devices the AppState branch
// wins first and reports "dismiss", even though the callback arrives a moment
// later. Keep our own listener alive briefly so a valid OAuth result is never
// mistaken for the user cancelling the browser.
async function openOAuthSession(
  startUrl: string,
  redirectTo: string,
  onRedirect?: () => void,
): Promise<string | null> {
  let redirectedUrl: string | null = null;
  let resolveRedirect: ((url: string) => void) | null = null;
  let redirectNotified = false;
  const redirectPromise = new Promise<string>(resolve => {
    resolveRedirect = resolve;
  });
  const acceptRedirect = (url: string) => {
    markOAuthCallbackHandled(url);
    redirectedUrl = url;
    if (!redirectNotified) {
      redirectNotified = true;
      onRedirect?.();
    }
    resolveRedirect?.(url);
    return url;
  };

  const subscription = Platform.OS === 'android'
    ? Linking.addEventListener('url', event => {
        if (!event.url.startsWith(redirectTo)) return;
        acceptRedirect(event.url);
      })
    : null;
  const routeCallback = Platform.OS === 'android'
    ? waitForOAuthCallback(redirectTo)
    : null;

  try {
    const result = await WebBrowser.openAuthSessionAsync(
      startUrl,
      redirectTo,
      Platform.OS === 'android'
        ? {
            // Keep Chrome Custom Tabs in Selah's task. The default separate-task
            // return uses Android's lateral task-switch animation, which made the
            // loading surface look as though it slid in after Google sign-in.
            createTask: false,
            showInRecents: false,
          }
        : undefined,
    );
    if (result.type === 'success') {
      return acceptRedirect(result.url);
    }

    if (Platform.OS === 'android' && (result.type === 'cancel' || result.type === 'dismiss')) {
      if (redirectedUrl) return redirectedUrl;
      const lateRedirect = await Promise.race([
        redirectPromise,
        routeCallback!.promise,
        new Promise<null>(resolve => setTimeout(() => resolve(null), 1500)),
      ]);
      if (lateRedirect) {
        return acceptRedirect(lateRedirect);
      }
    }

    if (result.type === 'cancel' || result.type === 'dismiss') return null;
    throw new Error('Sign-in was interrupted.');
  } finally {
    subscription?.remove();
    routeCallback?.cancel();
  }
}

async function readFunctionError(error: unknown): Promise<DeleteAccountResponse | null> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!context || typeof context !== 'object') return null;

  const json = (context as { json?: () => Promise<unknown> }).json;
  if (typeof json !== 'function') return null;

  try {
    const body = await json.call(context);
    return body && typeof body === 'object' ? body as DeleteAccountResponse : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authHandoff, setAuthHandoff] = useState(false);
  const holdPermanentSessionRef = useRef(false);
  const heldPermanentSessionRef = useRef<Session | null>(null);

  const beginAuthHandoff = useCallback(() => setAuthHandoff(true), []);
  const completeAuthHandoff = useCallback(() => setAuthHandoff(false), []);

  useEffect(() => {
    let mounted = true;

    // Fresh installs get their anonymous Supabase session HERE, behind the
    // launch splash, before anything renders. Identity then exists from the
    // very first event — onboarding steps, install, everything belongs to one
    // PostHog person instead of a pre-sign-in "ghost" — and the local-data
    // scope starts directly in the guest namespace (a session arriving
    // mid-onboarding would unmount LocalDataScopeGate's children and reset the
    // user's progress, so it must complete before loading flips).
    // Never mint after sign-out: an onboarded, signed-out user must land on
    // the sign-in screen. On failure (offline first launch) continue
    // signed-out — the guest button and provider sign-in create the session
    // later exactly as before.
    const bootstrap = async () => {
      let bootSession: Session | null = null;
      try {
        const { data } = await supabase.auth.getSession();
        bootSession = data.session;
        if (!bootSession) {
          const onboarded = await readOnboardingCompleted(false).catch(() => true);
          if (!onboarded) {
            // Bounded wait: fetch has no timeout, and a stalled network here
            // would hold the splash forever on a brand-new install. Past the
            // deadline the app proceeds signed-out (the pre-boot-mint flow); if
            // the request then lands late mid-onboarding, the scope swap resets
            // onboarding progress — rare and recoverable, unlike an eternal
            // splash.
            const anon = await Promise.race([
              supabase.auth.signInAnonymously(),
              new Promise<null>(resolve => setTimeout(() => resolve(null), 8000)),
            ]);
            if (anon && !anon.error && anon.data.session) bootSession = anon.data.session;
          }
        }
      } catch (error) {
        // `loading` staying true keeps the splash up FOREVER — the worst
        // possible outcome, invisible to the reader and to Sentry alike. A
        // rejected getSession (corrupted storage) or a sign-in transport throw
        // must instead report itself and proceed signed-out: every downstream
        // flow (guest button, provider sign-in) can still mint a session later.
        Sentry.captureException(error);
      }
      if (!mounted) return;
      setSession(bootSession);
      setLoading(false);
      syncGuestQuotaCache(bootSession);
    };
    bootstrap();

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      // Existing-account guest migration temporarily changes Supabase's global
      // session before the server-side merge is complete. Keep React on the
      // guest identity so sync gates cannot hydrate or overwrite either account
      // until the migration has committed.
      if (holdPermanentSessionRef.current && next && !next.user.is_anonymous) {
        heldPermanentSessionRef.current = next;
        return;
      }
      setSession(next);
      syncGuestQuotaCache(next);

      // Guests included: the Supabase user id survives the guest→account
      // upgrade, so identifying everyone gives one lifetime per person.
      if (next?.user) {
        // Email addresses stay in Supabase and are never copied into PostHog.
        // The onboarding first name is the one deliberate exception (sent via
        // setPersonProperties) so persons are recognizable in the People list.
        identifyUser(next.user.id, !!next.user.is_anonymous);
      } else if (event === 'SIGNED_OUT') {
        // Only a real sign-out clears the analytics identity. INITIAL_SESSION
        // with no session (every pre-onboarding launch) must NOT reset, or each
        // launch mints a new anonymous person in PostHog.
        resetAnalytics();
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Google uses Supabase's web OAuth flow (browser → PKCE code exchange).
  // `reuseProviderSession` skips the forced Google account picker — for the
  // second OAuth leg after an identity_already_exists conflict, the user chose
  // their account seconds ago in the same browser session, so Google should
  // silently redirect instead of asking again (the "sign in twice" complaint).
  const signInWithProvider = useCallback(async (
    provider: OAuthProvider,
    handoffOnReturn = false,
    reuseProviderSession = false,
  ) => {
    const redirectTo = Linking.createURL('/auth/callback');

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: reuseProviderSession ? undefined : oauthProviderQueryParams(provider),
      },
    });
    if (error) throw error;
    if (!data?.url) throw new Error('Could not start sign-in.');

    const callbackUrl = await openOAuthSession(
      data.url,
      redirectTo,
      handoffOnReturn ? beginAuthHandoff : undefined,
    );
    // User dismissed the browser — not an error worth surfacing.
    if (!callbackUrl) return false;

    const { queryParams } = Linking.parse(callbackUrl);
    const code = queryParams?.code;
    if (queryParams?.error || typeof code !== 'string') {
      const description = queryParams?.error_description;
      throw new Error(
        typeof description === 'string' ? description : 'Sign-in failed. Please try again.'
      );
    }

    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
    return true;
  }, [beginAuthHandoff]);

  // Native Apple sign-in: native sheet → identity token → Supabase signInWithIdToken.
  // Used for fresh sign-in (onboarding + sign-in screens). Guest upgrade goes through
  // the web OAuth linkIdentity flow in createAccount, since native id-token sign-in
  // can't link to an existing anonymous user without losing their data.
  const signInWithApple = useCallback(async () => {
    try {
      // Apple signs the (hashed) nonce; Supabase verifies against the raw nonce.
      const rawNonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        rawNonce,
      );

      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });

      if (!credential.identityToken) throw new Error('Apple did not return an identity token.');

      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
        nonce: rawNonce,
      });
      if (error) throw error;

      // Apple only returns the name on the very first authorization — capture it then.
      const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
        .filter(Boolean)
        .join(' ')
        .trim();
      if (fullName) {
        await supabase.auth.updateUser({ data: { full_name: fullName } }).catch(() => {});
      }
      return true;
    } catch (e) {
      // User tapped Cancel on the native sheet — not an error worth surfacing.
      if ((e as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return false;
      throw e;
    }
  }, []);

  const signInWithGoogle = useCallback(
    () => signInWithProvider('google', true),
    [signInWithProvider],
  );

  const mergeSnapshotIntoCurrentAccount = useCallback(async (
    mode: 'linked' | 'existing' | 'recovery',
    snapshot: AccountUpgradeSnapshot,
    options?: {
      guestAccessToken?: string;
    },
  ): Promise<MergeAccountResponse> => {
    const { data, error } = await supabase.functions.invoke<MergeAccountResponse>(
      'merge-guest-account',
      {
        body: {
          mode,
          snapshot,
          ...(options ?? {}),
        },
      },
    );
    if (error) {
      const detail = await readFunctionError(error);
      throw new Error(detail?.error ?? 'Could not merge your guest progress. Please try again.');
    }
    if (!data?.success) {
      throw new Error(data?.error ?? 'Could not merge your guest progress. Please try again.');
    }
    return data;
  }, []);

  // First attempt the safe, in-place path. A new provider identity remains on
  // the anonymous user's UUID, preserving quota ownership and all app rows. An
  // identity conflict is returned to the UI for explicit consent; no second
  // sign-in starts automatically.
  const createAccount = useCallback(async (
    provider: OAuthProvider,
  ): Promise<AccountUpgradeResult> => {
    const { data: sessionData } = await supabase.auth.getSession();
    const guestSession = sessionData.session;
    if (!guestSession?.user?.is_anonymous) {
      return {
        status: await signInWithProvider(provider) ? 'success' : 'cancelled',
      } as AccountUpgradeResult;
    }

    const snapshot = await captureAccountUpgradeSnapshot();

    const redirectTo = Linking.createURL('/auth/callback');
    const { data, error } = await supabase.auth.linkIdentity({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: oauthProviderQueryParams(provider),
      },
    });
    if (error) {
      if (isExistingIdentityError(error)) {
        return { status: 'existing-account', provider };
      }
      if (authErrorCode(error) === 'manual_linking_disabled') {
        throw new Error('Account linking is unavailable. Please contact Selah support.');
      }
      throw error;
    }
    if (!data?.url) throw new Error('Could not start account creation.');

    const callbackUrl = await openOAuthSession(data.url, redirectTo);
    if (!callbackUrl) return { status: 'cancelled' };

    const { queryParams } = Linking.parse(callbackUrl);
    const callbackError = oauthCallbackError(queryParams);
    if (callbackError.code === 'identity_already_exists') {
      return { status: 'existing-account', provider };
    }
    const code = queryParam(queryParams?.code);
    if (queryParams?.error || callbackError.code || !code) {
      throw new Error(callbackError.message);
    }

    const { data: exchangeData, error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      if (isExistingIdentityError(exchangeError)) {
        return { status: 'existing-account', provider };
      }
      throw exchangeError;
    }

    const linkedSession = exchangeData.session;
    if (
      !linkedSession ||
      linkedSession.user.id !== guestSession.user.id ||
      linkedSession.user.is_anonymous
    ) {
      await supabase.auth.setSession({
        access_token: guestSession.access_token,
        refresh_token: guestSession.refresh_token,
      });
      throw new Error('Account linking changed unexpectedly. Your guest progress was kept.');
    }

    // The UUID is unchanged, so a backend failure cannot strand data under a
    // different account. Prefer the full merge endpoint, but fall back to the
    // normal sync engine plus a direct journey upsert if it is temporarily
    // unavailable after the identity has already linked.
    try {
      const merged = await mergeSnapshotIntoCurrentAccount('linked', snapshot);
      if (merged.journey) await writeJourneyData(merged.journey);
    } catch (error) {
      console.warn('[auth] linked-account merge deferred', error);
      import('@/lib/userDataSync')
        .then(({ syncUserData }) => syncUserData(linkedSession.user.id, false))
        .catch(() => {});
      const { error: journeyError } = await supabase
        .from('journeys')
        .upsert(
          { user_id: linkedSession.user.id, state: snapshot.journey },
          { onConflict: 'user_id' },
        );
      if (journeyError) {
        console.warn('[auth] linked-account journey backup deferred', journeyError);
      }
    }
    return { status: 'success' };
  }, [mergeSnapshotIntoCurrentAccount, signInWithProvider]);

  // Explicit returning-user path. The UI asks which active journey should win
  // before this starts. All other saved content and completed journey history
  // are merged idempotently on the server.
  const mergeGuestIntoExistingAccount = useCallback(async (
    provider: OAuthProvider,
  ) => {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const guestSession = sessionData.session;
    if (!guestSession?.user?.is_anonymous) {
      throw new Error('The guest session is no longer active. Please try again.');
    }

    const snapshot = await captureAccountUpgradeSnapshot();
    holdPermanentSessionRef.current = true;
    heldPermanentSessionRef.current = null;
    let migrationTargetSession: Session | null = null;

    try {
      // Second OAuth leg (after the linkIdentity conflict) — reuse the account
      // the user just picked instead of showing Google's chooser again.
      const signedIn = await signInWithProvider(provider, false, true);
      if (!signedIn) {
        holdPermanentSessionRef.current = false;
        return false;
      }

      const { data: targetSessionData, error: targetSessionError } =
        await supabase.auth.getSession();
      if (targetSessionError) throw targetSessionError;
      const targetSession =
        heldPermanentSessionRef.current ?? targetSessionData.session;
      if (!targetSession || targetSession.user.is_anonymous) {
        throw new Error('A permanent account was not selected.');
      }
      migrationTargetSession = targetSession;

      const merged = await mergeSnapshotIntoCurrentAccount('existing', snapshot, {
        guestAccessToken: guestSession.access_token,
      });
      await finalizeExistingAccountLocalMerge({
        guestUserId: guestSession.user.id,
        targetUserId: targetSession.user.id,
        snapshot,
        mergedJourney: merged.journey,
      });

      holdPermanentSessionRef.current = false;
      heldPermanentSessionRef.current = null;
      // Publishing the identity atomically unmounts the guest namespace. The
      // local-data gate then activates and hydrates only this target account.
      setSession(targetSession);
      syncGuestQuotaCache(targetSession);
      return true;
    } catch (error) {
      holdPermanentSessionRef.current = false;
      heldPermanentSessionRef.current = null;

      // If the backend did not delete the guest, restore it and leave the user
      // exactly where they started. A failed restore means deletion probably
      // committed but its response was lost; merge the snapshot into the still
      // active permanent account once more (idempotently) before publishing it.
      const { data: restored, error: restoreError } = await supabase.auth.setSession({
        access_token: guestSession.access_token,
        refresh_token: guestSession.refresh_token,
      });
      if (!restoreError && restored.session?.user.is_anonymous) {
        setSession(restored.session);
        syncGuestQuotaCache(restored.session);
        throw error;
      }

      let targetSession = migrationTargetSession;
      if (targetSession) {
        const { data: targetRestore, error: targetRestoreError } =
          await supabase.auth.setSession({
            access_token: targetSession.access_token,
            refresh_token: targetSession.refresh_token,
          });
        if (!targetRestoreError && targetRestore.session) {
          targetSession = targetRestore.session;
        }
      }
      if (targetSession && !targetSession.user.is_anonymous) {
        const recovered = await mergeSnapshotIntoCurrentAccount('recovery', snapshot);
        await finalizeExistingAccountLocalMerge({
          guestUserId: guestSession.user.id,
          targetUserId: targetSession.user.id,
          snapshot,
          mergedJourney: recovered.journey,
        });
        setSession(targetSession);
        syncGuestQuotaCache(targetSession);
        return true;
      }

      throw error;
    }
  }, [mergeSnapshotIntoCurrentAccount, signInWithProvider]);

  // Returning user who wants their existing account WITHOUT their guest data.
  // Signs into the permanent account normally (no hold, no merge) and discards
  // the abandoned guest's local namespace so it can never linger or resurface.
  const signInToExistingAccount = useCallback(async (provider: OAuthProvider) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const guestUserId = sessionData.session?.user?.is_anonymous
      ? sessionData.session.user.id
      : null;

    // Also a post-conflict second leg — skip the account chooser (see above).
    const signedIn = await signInWithProvider(provider, false, true);
    if (!signedIn) return false;

    if (guestUserId) {
      await clearLocalDataScope(guestUserId).catch(() => {});
    }
    return true;
  }, [signInWithProvider]);

  // Local scope, like deleteAccount: the default global scope revokes every
  // session server-side, so an offline tap threw before any local cleanup ran
  // and the reader simply stayed signed in with nothing to show for it. Signing
  // out is a device act; the refresh token expires on its own.
  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
    await clearLocalUserDataForAuthExit();
  }, []);

  const updateDisplayName = useCallback(async (name: string) => {
    const { data, error } = await supabase.auth.updateUser({ data: { full_name: name } });
    if (error) throw error;
    if (data.user) setSession((prev) => (prev ? { ...prev, user: data.user } : prev));
  }, []);

  // Apple-linked accounts first obtain a fresh one-time native authorization
  // code. Only the Edge Function receives that code; the Apple signing key and
  // client secret remain server-side. The server revokes Apple before deleting
  // the Supabase user, and never returns success for a partial deletion.
  const deleteAccount = useCallback(async () => {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;

    const currentUser = sessionData.session?.user;
    if (!currentUser) throw new Error('Your session has expired. Please sign in again.');

    let body: Record<string, string> | undefined;
    if (hasAppleIdentity(currentUser)) {
      if (Platform.OS !== 'ios' || !(await AppleAuthentication.isAvailableAsync())) {
        // Android cannot obtain Apple's one-time revocation code. Hand off to
        // the public deletion resource instead of sending the reader to another
        // device; support verifies ownership and completes the request there.
        await Linking.openURL(ACCOUNT_DELETION_URL);
        return false;
      }

      const rawNonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        rawNonce,
      );
      const state = Crypto.randomUUID();

      let credential: AppleAuthentication.AppleAuthenticationCredential;
      try {
        credential = await AppleAuthentication.signInAsync({
          requestedScopes: [],
          nonce: hashedNonce,
          state,
        });
      } catch (error) {
        if ((error as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return false;
        throw error;
      }

      if (credential.state !== state) {
        throw new Error('Apple confirmation could not be verified. Please try again.');
      }
      if (!credential.authorizationCode) {
        throw new Error('Apple did not return an authorization code. Please try again.');
      }

      body = {
        appleAuthorizationCode: credential.authorizationCode,
        appleNonce: rawNonce,
      };
    }

    const { data, error } = await supabase.functions.invoke<DeleteAccountResponse>(
      'delete-account',
      body ? { body } : undefined,
    );
    if (error) {
      const detail = await readFunctionError(error);
      throw new Error(detail?.error ?? 'Could not delete account. Please try again.');
    }
    if (!data?.success) {
      throw new Error(data?.error ?? 'Could not delete account. Please try again.');
    }

    // The auth user no longer exists. Wipe its exact namespace before the auth
    // event can switch storage to the signed-out namespace.
    await clearLocalUserDataForDeletion(currentUser.id);
    await supabase.auth.signOut({ scope: 'local' });
    return true;
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const currentUser = session?.user ?? null;
    const guest = currentUser?.is_anonymous === true;
    return {
      session,
      user: currentUser,
      loading,
      isGuest: guest,
      isSignedIn: !!session && !guest,
      displayName: deriveDisplayName(currentUser),
      authHandoff,
      beginAuthHandoff,
      completeAuthHandoff,
      signInWithApple,
      signInWithGoogle,
      createAccount,
      mergeGuestIntoExistingAccount,
      signInToExistingAccount,
      signOut,
      updateDisplayName,
      deleteAccount,
    };
  }, [
    session,
    loading,
    authHandoff,
    beginAuthHandoff,
    completeAuthHandoff,
    signInWithApple,
    signInWithGoogle,
    createAccount,
    mergeGuestIntoExistingAccount,
    signInToExistingAccount,
    signOut,
    updateDisplayName,
    deleteAccount,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
