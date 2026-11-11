const SHARE_MESSAGE = 'Selah — a quiet place to read and return to Scripture.';
const ANDROID_PACKAGE = 'com.selahbible.reader';

export type StoreSharePlatform = 'ios' | 'android' | string;

export type ConfiguredStoreUrls = {
  ios?: string;
  android?: string;
};

// The live store listings. Public, so they ship as defaults; the env vars only
// override them (e.g. for a test listing).
const DEFAULT_STORE_URLS: Required<ConfiguredStoreUrls> = {
  ios: 'https://apps.apple.com/app/selah-bible-app-for-beginners/id6782827758',
  android: `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`,
};

const configuredStoreUrls: ConfiguredStoreUrls = {
  ios: process.env.EXPO_PUBLIC_IOS_APP_STORE_URL?.trim() || DEFAULT_STORE_URLS.ios,
  android: process.env.EXPO_PUBLIC_ANDROID_PLAY_STORE_URL?.trim() || DEFAULT_STORE_URLS.android,
};

function isValidIosStoreUrl(url: URL): boolean {
  return (
    url.protocol === 'https:' &&
    url.hostname === 'apps.apple.com' &&
    /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id\d+\/?$/.test(url.pathname)
  );
}

function isValidAndroidStoreUrl(url: URL): boolean {
  return (
    url.protocol === 'https:' &&
    url.hostname === 'play.google.com' &&
    url.pathname === '/store/apps/details' &&
    url.searchParams.get('id') === ANDROID_PACKAGE
  );
}

export function getStoreShareUrl(
  platform: StoreSharePlatform,
  urls: ConfiguredStoreUrls = configuredStoreUrls,
): string | undefined {
  const configuredUrl = platform === 'ios' ? urls.ios : platform === 'android' ? urls.android : undefined;
  if (!configuredUrl?.trim()) return undefined;

  try {
    const parsedUrl = new URL(configuredUrl.trim());
    const valid =
      platform === 'ios'
        ? isValidIosStoreUrl(parsedUrl)
        : platform === 'android' && isValidAndroidStoreUrl(parsedUrl);

    return valid ? parsedUrl.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function getStoreSharePayload(
  platform: StoreSharePlatform,
  urls: ConfiguredStoreUrls = configuredStoreUrls,
): { message: string; url?: string } {
  const url = getStoreShareUrl(platform, urls);
  if (!url) return { message: SHARE_MESSAGE };

  // iOS shares `url` as its own item (a link preview), so repeating it in the
  // message would show the link twice. Android ignores `url`, so the link has
  // to ride in the message there.
  if (platform === 'ios') return { message: SHARE_MESSAGE, url };
  return {
    message: `${SHARE_MESSAGE} ${url}`,
    url,
  };
}
