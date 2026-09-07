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

// A notification tap can arrive before the root Stack exists (a cold start from
// the tap) or while the gate is still about to redirect. Deep-link only once
// the gate would leave the current route alone. Until the app's <Stack> has
// mounted the route segments are empty (seg0 undefined) and the gate's answer
// is '/(tabs)' — so this also covers the mount race, where router.push throws
// ("navigate before mounting the Root Layout"). Note useRootNavigationState()
// is NOT a mount signal: it reads expo-router's internal root navigator, which
// exists before the app's Stack does.
export function canDeliverNotificationRoute(args: {
  seg0: string | undefined;
  onboarded: boolean;
  authed: boolean;
  firstReadingPending: boolean;
}): boolean {
  return routeRedirectTarget(args.seg0, args.onboarded, args.authed, args.firstReadingPending) === null;
}
