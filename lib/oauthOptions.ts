export type OAuthProvider = 'apple' | 'google';

// Extra query params appended to a provider's OAuth authorization URL.
//
// On iOS, WebBrowser.openAuthSessionAsync runs an ASWebAuthenticationSession,
// which shares Safari's cookie jar. When exactly one Google account is already
// signed in there, Google's authorization endpoint silently re-uses it and
// skips the account chooser — so people can never pick a different account.
// prompt=select_account forces Google to always show the picker. Apple's web
// flow has no equivalent, so we send nothing for it.
export function oauthProviderQueryParams(
  provider: OAuthProvider,
): Record<string, string> | undefined {
  return provider === 'google' ? { prompt: 'select_account' } : undefined;
}
