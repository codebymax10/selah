import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import SelahLoadingScreen from '@/components/SelahLoadingScreen';
import {
  deliverOAuthCallback,
  hasPendingOAuthCallback,
  markOAuthCallbackHandled,
  wasOAuthCallbackHandled,
} from '@/lib/oauthCallback';
import { supabase } from '@/lib/supabase';

// Android delivers WebBrowser OAuth results to both the auth-session listener
// and Expo Router. The originating operation stays in control while it exists.
// If the OS recreated the JS process while the browser was open, this route
// exchanges the code itself so a valid sign-in cannot fall back to onboarding.
export default function OAuthCallbackScreen() {
  const router = useRouter();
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

    const leaveCallback = () => {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    };

    const frame = requestAnimationFrame(() => {
      if (hasPendingOAuthCallback(callbackUrl)) {
        leaveCallback();

        // Let the originating screen become active before its pending auth call
        // resumes. Otherwise Android can drop the existing-account Alert, or a
        // successful session redirect can race this callback screen's `back()`.
        setTimeout(() => deliverOAuthCallback(callbackUrl), 300);
        return;
      }

      if (wasOAuthCallbackHandled(callbackUrl) || !code) {
        leaveCallback();
        return;
      }

      // No in-memory operation survived to consume the callback. Stay on the
      // loading surface while restoring the session, then let the root gate
      // choose tabs/onboarding from the durable auth and staged-profile state.
      markOAuthCallbackHandled(callbackUrl);
      supabase.auth.exchangeCodeForSession(code)
        .then(({ error }) => {
          if (error) console.warn('[auth] callback recovery failed', error);
        })
        .finally(() => {
          if (!cancelled) router.replace('/');
        });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [params.code, params.error, params.error_code, params.error_description, router]);

  return <SelahLoadingScreen />;
}
