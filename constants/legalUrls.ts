const DEFAULT_LEGAL_SITE_ORIGIN = 'https://codebymax10.github.io/bibleai';

// One canonical public origin keeps the Play Console listing, the in-app
// fallback, and the generated GitHub Pages site pointed at the same resources.
// A different production host can be selected without shipping code changes.
export const LEGAL_SITE_ORIGIN = (
  process.env.EXPO_PUBLIC_LEGAL_SITE_URL || DEFAULT_LEGAL_SITE_ORIGIN
).replace(/\/$/, '');

export const PRIVACY_POLICY_URL = `${LEGAL_SITE_ORIGIN}/privacy.html`;
export const ACCOUNT_DELETION_URL = `${LEGAL_SITE_ORIGIN}/delete-account.html`;
