import type { SupabaseClient } from '@supabase/supabase-js';

type SessionStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

// Supabase holds its session lock while refreshing. Local sign-out must be
// able to settle that request even when the network never responds.
export function createExitAwareAuthFetch(fetcher: typeof globalThis.fetch) {
  const pendingRefreshes = new Set<() => void>();
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    if (!url.pathname.endsWith('/auth/v1/token') || url.searchParams.get('grant_type') !== 'refresh_token') {
      return fetcher(input, init);
    }
    const controller = new AbortController();
    const signal = init?.signal ?? (typeof input === 'object' && 'signal' in input ? input.signal : null);
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort);
    let cancel!: () => void;
    const cancelled = new Promise<Response>(resolve => {
      cancel = () => {
        // A terminal auth error releases the SDK lock without its network
        // retry loop. This response exists only during an explicit local exit.
        resolve(new Response(JSON.stringify({ code: 'refresh_token_not_found', message: 'Local session ended' }), {
          status: 400, headers: { 'Content-Type': 'application/json' },
        }));
        controller.abort();
      };
    });
    pendingRefreshes.add(cancel);
    try {
      return await Promise.race([cancelled, fetcher(input, { ...init, signal: controller.signal })]);
    } finally {
      pendingRefreshes.delete(cancel);
      signal?.removeEventListener('abort', abort);
    }
  };
  return { fetch, cancelPendingRefreshes: () => pendingRefreshes.forEach(cancel => cancel()) };
}

export function createLocalAuthStorage(storage: SessionStorage) {
  let exiting = false;
  return {
    getItem: (key: string) => exiting ? Promise.resolve(null) : storage.getItem(key),
    setItem: (key: string, value: string) => exiting ? Promise.resolve() : storage.setItem(key, value),
    removeItem: (key: string) => storage.removeItem(key),
    beginExit: () => { exiting = true; },
    endExit: () => { exiting = false; },
  };
}

// signOut({ scope: 'local' }) still calls /logout when a token is stored.
// Remove the persisted credentials first, then let the public SDK signOut
// clear its state and emit SIGNED_OUT without needing the network.
export async function exitLocalSession(
  auth: SupabaseClient['auth'],
  storage: ReturnType<typeof createLocalAuthStorage>,
  storageKey: string,
  cancelPendingRefreshes: () => void = () => {},
): Promise<void> {
  // AppState owns auto-refresh. Disabling it here also disables refresh for a
  // subsequent login until the app next returns to the foreground. The storage
  // guard below handles any refresh that is already running during this exit.
  const raw = await storage.getItem(storageKey);
  let accessToken: string | undefined;
  try { accessToken = raw ? JSON.parse(raw).access_token : undefined; } catch { /* corrupt session */ }
  // An already-running token refresh must not restore credentials between the
  // purge and signOut acquiring the SDK's session lock.
  storage.beginExit();
  try {
    await Promise.all([
      storage.removeItem(storageKey),
      storage.removeItem(`${storageKey}-code-verifier`),
      storage.removeItem(`${storageKey}-user`),
    ]);
    cancelPendingRefreshes();
    const { error } = await auth.signOut({ scope: 'local' });
    if (error) throw error;
  } finally {
    storage.endExit();
  }
  // Revocation is best effort and cannot delay leaving this device. Calling
  // admin.signOut with the captured token cannot sign out a later local login.
  if (accessToken) void auth.admin.signOut(accessToken, 'local').catch(() => {});
}
