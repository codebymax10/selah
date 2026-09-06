export type GateRedirectTarget =
  | '/onboarding'
  | '/(auth)/sign-in'
  | '/(tabs)'
  | '/first-reading'
  | null;

// The gate's routing decision for the current location — null when the user is
// allowed to stay. OAuth callback must remain mounted long enough to deliver or
// recover its one-time PKCE code; the callback route redirects itself afterward.
export function routeRedirectTarget(
  seg0: string | undefined,
  onboarded: boolean,
  authed: boolean,
  firstReadingPending = false,
): GateRedirectTarget {
  const inOnboarding = seg0 === 'onboarding';
  const inAuth = seg0 === '(auth)';
  const inAuthCallback = seg0 === 'auth';
  const inLegal = seg0 === 'legal';

  if (inAuthCallback) return null;
  if (!onboarded) return inOnboarding || inLegal ? null : '/onboarding';
  if (!authed) return inAuth || inLegal ? null : '/(auth)/sign-in';
  if (firstReadingPending && !inLegal && seg0 !== 'first-reading') return '/first-reading';
  return inOnboarding || inAuth || seg0 === undefined ? '/(tabs)' : null;
}
