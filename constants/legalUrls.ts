const DEFAULT_LEGAL_SITE_ORIGIN = 'https://selahbibleapp.net';

// One canonical public origin keeps the Play Console listing, the in-app
// links, and the website pointed at the same resources. A different
// production host can be selected without shipping code changes.
export const LEGAL_SITE_ORIGIN = (
  process.env.EXPO_PUBLIC_LEGAL_SITE_URL || DEFAULT_LEGAL_SITE_ORIGIN
).replace(/\/$/, '');

export const PRIVACY_POLICY_URL = `${LEGAL_SITE_ORIGIN}/privacy.html`;
export const TERMS_OF_USE_URL = `${LEGAL_SITE_ORIGIN}/terms-and-conditions.html`;
export const ACCOUNT_DELETION_URL = `${LEGAL_SITE_ORIGIN}/delete-account.html`;
