import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import SelahLoadingScreen from '@/components/SelahLoadingScreen';
import {
  claimOAuthCallbackForRecovery,
  deliverOAuthCallback,
  hasPendingOAuthCallback,
  markOAuthCallbackHandled,
  wasOAuthCallbackHandled,
} from '@/lib/oauthCallback';
import { useAuth } from '@/lib/AuthContext';
import { setPersonProperties, track } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';
import { NativeLaunchScreen } from '@/modules/liquid-glass';

// Android delivers WebBrowser OAuth results to both the auth-session listener
// and Expo Router. The originating operation stays in control while it exists.
// If the OS recreated the JS process while the browser was open, this route
// exchanges the code itself so a valid sign-in cannot fall back to onboarding.
export default function OAuthCallbackScreen() {
  const router = useRouter();
  const { beginAuthHandoff, completeAuthHandoff } = useAuth();
  const params = useLocalSearchParams<{
    code?: string | string[];
    error?: string | string[];
    error_code?: string | string[];
    error_description?: string | string[];
  }>();

  useEffect(() => {
    const first = (value: string | string[] | undefined) =>
      Array.isArray(value) ? value[0] : value;
    const callbackUrl = Linking.createURL('/auth/callback', {
      queryParams: {
        code: first(params.code),
        error: first(params.error),
        error_code: first(params.error_code),
        error_description: first(params.error_description),
      },
    });
    const code = first(params.code);
    let cancelled = false;
    let veilFrame: number | undefined;
    let paintedVeilFrame: number | undefined;

    const leaveCallback = () => {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    };

    // Exchange the code here when no operation will. The root gate then routes
    // from the durable session; the veil raised above stays until Home lowers it.
    // The originating screen (if any) already reported this attempt as
    // cancelled, so this is the only place a recovered sign-in gets counted.
    const recoverSession = (pkceCode: string): Promise<void> => {
      beginAuthHandoff();
      return supabase.auth.exchangeCodeForSession(pkceCode)
        .then(({ data, error }) => {
          if (error) {
            completeAuthHandoff();
            console.warn('[auth] callback recovery failed', error);
            return;
          }
          const provider = data.session?.user.app_metadata?.provider;
          if (provider === 'apple' || provider === 'google') {
            track('user_signed_in', { provider });
            setPersonProperties({ auth_provider: provider });
          }
        });
    };

    const leaveBehindPaintedVeil = (afterLeave?: () => void) => {
      // The callback route is already the Selah loading surface. Promote that
      // surface to the root-level veil, then allow one whole painted frame
      // before popping this route. Without this handoff, Android can reveal the
      // sign-in route during the 300ms callback-delivery delay below.
      beginAuthHandoff();
      veilFrame = requestAnimationFrame(() => {
        paintedVeilFrame = requestAnimationFrame(() => {
          if (cancelled) return;
          leaveCallback();
          afterLeave?.();
        });
      });
    };

    const frame = requestAnimationFrame(() => {
      // Normally this is a no-op. If Android had to recreate the process while
      // the provider was open, it removes the cold-return cover only after the
      // real React loading screen has painted.
      NativeLaunchScreen.hide();

      if (hasPendingOAuthCallback(callbackUrl)) {
        // Let the originating screen become active before its pending auth call
        // resumes. Otherwise Android can drop the existing-account Alert, or a
        // successful session redirect can race this callback screen's `back()`.
        // The root veil remains above that screen for the entire delay.
        leaveBehindPaintedVeil(() => {
          setTimeout(() => {
            if (deliverOAuthCallback(callbackUrl)) return;
            // The operation's late-redirect window (1.5s) closed during this
            // delay and it already reported "cancelled": WebBrowser had said
            // "dismiss". Without this the code was never exchanged and a real
            // sign-in landed back on the sign-in screen with no error.
            if (code && claimOAuthCallbackForRecovery(callbackUrl)) recoverSession(code);
          }, 300);
        });
        return;
      }

      if (wasOAuthCallbackHandled(callbackUrl) || !code) {
        if (code) leaveBehindPaintedVeil();
        else leaveCallback();
        return;
      }

      // No in-memory operation survived to consume the callback. Stay on the
      // loading surface while restoring the session, then let the root gate
      // choose tabs/onboarding from the durable auth and staged-profile state.
      // Leaving before the exchange lands would route the still session-less
      // app through the sign-in screen (a phantom screen view) first.
      markOAuthCallbackHandled(callbackUrl);
      recoverSession(code).finally(() => {
        if (!cancelled) router.replace('/');
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (veilFrame !== undefined) cancelAnimationFrame(veilFrame);
      if (paintedVeilFrame !== undefined) cancelAnimationFrame(paintedVeilFrame);
    };
  }, [
    beginAuthHandoff,
    completeAuthHandoff,
    params.code,
    params.error,
    params.error_code,
    params.error_description,
    router,
  ]);

  return <SelahLoadingScreen />;
}
