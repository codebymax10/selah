import { supabase } from '@/lib/supabase';
import type { Translation } from '@/constants/BibleBooks';
import type { ChapterResponse } from './bibleApi.ts';
import { ChapterNotPrefetchedError, ChapterUnavailableError } from './chapterErrors.ts';

// Client side of the bible-chapter edge function: licensed api.bible
// translations (NIV / NLT) are fetched through Supabase, never directly — the
// api.bible key and quota live server-side.
//
// This module is imported LAZILY by lib/bibleApi.ts (dynamic import in the
// niv/nlt branch only). bibleApi.ts is exercised by the node test runner, and
// a static chain to lib/supabase.ts would drag `react-native` into node.

// True when the stored session's access token is expired or within a minute of
// it (`expires_at` is UNIX seconds) — refresh proactively instead of spending a
// round-trip to be rejected.
function isSessionExpiring(session: { expires_at?: number | null } | null | undefined): boolean {
  const expiresAt = session?.expires_at;
  if (!expiresAt) return false;
  return expiresAt * 1000 - Date.now() < 60_000;
}

// Network-level invoke failure (no HTTP response) — usually the app was
// backgrounded mid-fetch or a connectivity blip; worth one retry.
function isTransientFetchError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  if ((error as { name?: unknown }).name === 'FunctionsFetchError') return true;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' && /failed to send a request|network request failed/i.test(message);
}

// A 401 means the token was missing or no longer valid — the proactive check
// above trusts the device clock and the stored expiry, so a skewed clock or a
// stale stored session sends an expired token and every chapter fails. The
// function answers 404/429 for its own refusals, so a 401 is always auth.
function isAuthError(error: unknown): boolean {
  const context = (error as { context?: unknown } | null)?.context;
  return (context as { status?: unknown } | null)?.status === 401;
}

// One forced refresh shared by every chapter request that hit a 401 at once (a
// chapter turn fans out into the chapter, its neighbours' prefetches and the
// widget's Verse of the Day) — not one refresh each.
let authRefresh: Promise<string | undefined> | null = null;
function refreshAccessToken(): Promise<string | undefined> {
  authRefresh ??= supabase.auth.refreshSession()
    .then(({ data }) => data.session?.access_token)
    .catch(() => undefined)
    .finally(() => { authRefresh = null; });
  return authRefresh;
}

// Bound every proxy round-trip: React Native's fetch has no default deadline,
// so a connection that silently dies mid-request would otherwise leave the
// reader's chapter spinner up forever — and, on the post-sign-in Home load,
// hold the auth-handoff veil on screen with no way out. Wider than bibleApi's
// 10s public-domain deadline because this path adds the edge function and a
// possible upstream api.bible fetch.
const INVOKE_TIMEOUT_MS = 15_000;

async function invokeBibleChapter(args: {
  body: Record<string, unknown>;
  headers: Record<string, string>;
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), INVOKE_TIMEOUT_MS);
  try {
    const result = await supabase.functions.invoke('bible-chapter', {
      ...args,
      signal: controller.signal,
    });
    // An aborted fetch surfaces as a FunctionsFetchError, indistinguishable
    // from a connectivity blip — the flag lets the caller skip the pointless
    // transient retry after an already-long wait.
    return { ...result, timedOut: controller.signal.aborted };
  } finally {
    clearTimeout(timer);
  }
}

async function readInvokeError(error: unknown): Promise<{ status: number; message?: string; prefetch?: boolean } | null> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!context || typeof context !== 'object') return null;
  const status = (context as { status?: unknown }).status;
  if (typeof status !== 'number') return null;
  try {
    const body = await (context as { json: () => Promise<unknown> }).json();
    if (body && typeof body === 'object') {
      const { error: message, prefetch } = body as { error?: unknown; prefetch?: unknown };
      return {
        status,
        message: typeof message === 'string' ? message : undefined,
        prefetch: prefetch === true,
      };
    }
  } catch {
    // Body already consumed or not JSON — the status alone is enough.
  }
  return { status };
}

export async function fetchProxyChapter(
  bookId: string,
  chapter: number,
  translation: Translation,
  options: { prefetch?: boolean } = {},
): Promise<ChapterResponse> {
  const { data: sessionData } = await supabase.auth.getSession();
  let session = sessionData.session;
  if (isSessionExpiring(session)) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    if (refreshed.session) session = refreshed.session;
  }
  const accessToken = session?.access_token;
  if (!accessToken) throw new Error('Sign in to read this translation.');

  const body = { translation, bookId, chapter, ...(options.prefetch ? { prefetch: true } : {}) };
  const argsFor = (token: string) => ({ body, headers: { Authorization: `Bearer ${token}` } });
  let result = await invokeBibleChapter(argsFor(accessToken));
  if (result.error && !result.timedOut && isTransientFetchError(result.error)) {
    await new Promise(resolve => setTimeout(resolve, 400));
    result = await invokeBibleChapter(argsFor(accessToken));
  }
  // Reactive backstop for a token the proactive refresh missed: refresh and
  // retry once with the new one (as the AI proxy does).
  if (result.error && !result.timedOut && isAuthError(result.error)) {
    const freshToken = await refreshAccessToken();
    if (freshToken) result = await invokeBibleChapter(argsFor(freshToken));
  }
  if (result.error) {
    const detail = await readInvokeError(result.error);
    if (detail?.status === 404 && detail.prefetch) throw new ChapterNotPrefetchedError();
    if (detail?.status === 429) {
      throw new ChapterUnavailableError(
        detail.message ?? 'This chapter isn’t available right now. Please try again later.',
      );
    }
    throw new Error('Could not load this chapter.');
  }

  const data = result.data as ChapterResponse | null;
  if (!data || !Array.isArray(data.verses) || data.verses.length === 0) {
    throw new Error('Malformed chapter response');
  }
  return data;
}
