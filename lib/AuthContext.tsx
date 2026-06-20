import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
// Native Apple sign-in is parked — see signInWithApple below. Re-add these
// imports when restoring it: `expo-apple-authentication`, `expo-crypto`.
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { clearGuestUsageCache, prefetchGuestUsage } from '@/lib/guestQuotaCache';

WebBrowser.maybeCompleteAuthSession();

type OAuthProvider = 'apple' | 'google';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  // True when the session is an anonymous (guest) one, false for a real account.
  // `session`/`user` are truthy for BOTH — always use these to tell them apart.
  isGuest: boolean;
  isSignedIn: boolean;
  displayName: string | null;
  signInWithApple: () => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  // Turn the current guest session into a real account (preserving their data),
  // or sign in normally if there's no guest session to upgrade.
  createAccount: (provider: OAuthProvider) => Promise<boolean>;
  signOut: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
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
async function clearLocalUserDataForDeletion() {
  await import('@/lib/userDataSync')
    .then(({ clearLocalUserDataForAccountDeletion }) => clearLocalUserDataForAccountDeletion())
    .catch(() => {});
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
      syncGuestQuotaCache(data.session);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      syncGuestQuotaCache(next);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Google uses Supabase's web OAuth flow (browser → PKCE code exchange).
  const signInWithProvider = useCallback(async (provider: OAuthProvider) => {
    const redirectTo = Linking.createURL('/auth/callback');

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) throw error;
    if (!data?.url) throw new Error('Could not start sign-in.');

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') {
      // User dismissed the browser — not an error worth surfacing.
      if (result.type === 'cancel' || result.type === 'dismiss') return false;
      throw new Error('Sign-in was interrupted.');
    }

    const { queryParams } = Linking.parse(result.url);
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
  }, []);

  // Apple sign-in is PARKED. The native flow needs the "Sign in with Apple"
  // entitlement, which a free/Personal Apple team can't provision — so it blocks
  // `expo run:ios` on the simulator. The button stays visible but this is a stub
  // for now. Restore the implementation below (and the expo-apple-authentication /
  // expo-crypto imports + entitlement + app.json usesAppleSignIn) once a paid
  // Apple Developer team is set up.
  const signInWithApple = useCallback(async () => {
    throw new Error('Apple sign-in is temporarily unavailable. Please use Google or continue as guest.');
  }, []);

  /* PARKED — native Apple sheet → identity token → Supabase signInWithIdToken.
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
  */

  const signInWithGoogle = useCallback(() => signInWithProvider('google'), [signInWithProvider]);

  // Upgrade an anonymous (guest) session into a real account WITHOUT losing the
  // guest's data: linkIdentity keeps the same user id, so their journey, library,
  // and AI usage carry straight over. Falls back to a normal sign-in when there's
  // no guest session to upgrade, or when that identity already belongs to another
  // account (a returning user signing in on a fresh install).
  const createAccount = useCallback(async (provider: OAuthProvider) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const isAnon = sessionData.session?.user?.is_anonymous === true;
    if (!isAnon) return signInWithProvider(provider);

    const redirectTo = Linking.createURL('/auth/callback');
    const { data, error } = await supabase.auth.linkIdentity({
      provider,
      options: { redirectTo, skipBrowserRedirect: true },
    });
    // Manual linking unavailable (e.g. disabled in the project) → sign in fresh.
    if (error || !data?.url) return signInWithProvider(provider);

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') {
      if (result.type === 'cancel' || result.type === 'dismiss') return false;
      throw new Error('Account creation was interrupted.');
    }

    const { queryParams } = Linking.parse(result.url);
    const code = queryParams?.code;
    // That identity already belongs to another account (or another error) →
    // fall back to signing into the existing account.
    if (queryParams?.error || typeof code !== 'string') return signInWithProvider(provider);

    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
    return true;
  }, [signInWithProvider]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    await clearLocalUserDataForAuthExit();
  }, []);

  const updateDisplayName = useCallback(async (name: string) => {
    const { data, error } = await supabase.auth.updateUser({ data: { full_name: name } });
    if (error) throw error;
    if (data.user) setSession((prev) => (prev ? { ...prev, user: data.user } : prev));
  }, []);

  // Permanently deletes the auth user via the `delete-account` edge function
  // (the client/anon key can't delete users), then clears the local session.
  const deleteAccount = useCallback(async () => {
    const { error } = await supabase.functions.invoke('delete-account');
    if (error) throw error;
    await supabase.auth.signOut();
    await clearLocalUserDataForDeletion();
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
      signInWithApple,
      signInWithGoogle,
      createAccount,
      signOut,
      updateDisplayName,
      deleteAccount,
    };
  }, [session, loading, signInWithApple, signInWithGoogle, createAccount, signOut, updateDisplayName, deleteAccount]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
