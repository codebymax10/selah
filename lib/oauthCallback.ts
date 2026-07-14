type PendingOAuthCallback = {
  redirectTo: string;
  resolve: (url: string) => void;
};

let pending: PendingOAuthCallback | null = null;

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
  current.resolve(url);
  return true;
}
