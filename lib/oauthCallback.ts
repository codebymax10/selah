type PendingOAuthCallback = {
  redirectTo: string;
  resolve: (url: string) => void;
};

let pending: PendingOAuthCallback | null = null;
let handledCallbackKey: string | null = null;

function callbackKey(url: string): string {
  // Query-parameter ordering can differ between the native deep link and the
  // URL rebuilt by Expo Router. The PKCE code uniquely identifies this return.
  const code = /[?&]code=([^&#]*)/.exec(url)?.[1];
  return code ? `code:${code}` : url;
}

// Expo Router receives Android OAuth deep links even when WebBrowser's own
// listener loses the AppState race. Keep a tiny one-shot bridge between the
// callback route and the auth operation that opened the browser.
export function waitForOAuthCallback(redirectTo: string) {
  let entry: PendingOAuthCallback;
  const promise = new Promise<string>(resolve => {
    entry = { redirectTo, resolve };
    pending = entry;
  });

  return {
    promise,
    cancel() {
      if (pending === entry) pending = null;
    },
  };
}

export function deliverOAuthCallback(url: string): boolean {
  if (!pending || !url.startsWith(pending.redirectTo)) return false;
  const current = pending;
  pending = null;
  handledCallbackKey = callbackKey(url);
  current.resolve(url);
  return true;
}

export function hasPendingOAuthCallback(url: string): boolean {
  return !!pending && url.startsWith(pending.redirectTo);
}

// The Linking listener and WebBrowser result can claim the callback before the
// Expo Router copy renders. Remember that claim so the route never attempts a
// second PKCE exchange with the same one-time code.
export function markOAuthCallbackHandled(url: string) {
  handledCallbackKey = callbackKey(url);
}

export function wasOAuthCallbackHandled(url: string): boolean {
  return handledCallbackKey === callbackKey(url);
}

// The originating operation gave up on its late-callback window before the
// router copy of the deep link arrived, so nobody holds the code any more.
// Claim it for the callback route's own exchange — once — unless the code was
// already consumed by the Linking listener or WebBrowser result.
export function claimOAuthCallbackForRecovery(url: string): boolean {
  if (pending || wasOAuthCallbackHandled(url)) return false;
  handledCallbackKey = callbackKey(url);
  return true;
}
