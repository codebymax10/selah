const SHARE_MESSAGE = 'Selah — a quiet place to read and return to Scripture.';
const ANDROID_PACKAGE = 'com.selahbible.reader';

export type StoreSharePlatform = 'ios' | 'android' | string;

export type ConfiguredStoreUrls = {
  ios?: string;
  android?: string;
};

const configuredStoreUrls: ConfiguredStoreUrls = {
  ios: process.env.EXPO_PUBLIC_IOS_APP_STORE_URL,
  android: process.env.EXPO_PUBLIC_ANDROID_PLAY_STORE_URL,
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

  return {
    message: `${SHARE_MESSAGE} ${url}`,
    url,
  };
}
