import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import SelahLoadingScreen from '@/components/SelahLoadingScreen';
import { deliverOAuthCallback } from '@/lib/oauthCallback';

// Android delivers WebBrowser OAuth results to both the auth-session listener
// and Expo Router. This route absorbs Router's copy of the deep link so the
// screen that opened OAuth stays in control of the result (including the guest
// account's existing-identity recovery flow) instead of showing Unmatched Route.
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
    const frame = requestAnimationFrame(() => {
      if (router.canGoBack()) router.back();
      else router.replace('/');

      // Let the originating screen become active before its pending auth call
      // resumes. Otherwise Android can drop the existing-account Alert, or a
      // successful session redirect can race this callback screen's `back()`.
      setTimeout(() => deliverOAuthCallback(callbackUrl), 300);
    });
    return () => cancelAnimationFrame(frame);
  }, [params.code, params.error, params.error_code, params.error_description, router]);

  return <SelahLoadingScreen />;
}
