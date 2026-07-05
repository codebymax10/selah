import { supabase } from '@/lib/supabase';
import type { Translation } from '@/constants/BibleBooks';
import type { ChapterResponse } from './bibleApi.ts';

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

export async function fetchProxyChapter(
  bookId: string,
  chapter: number,
  translation: Translation,
): Promise<ChapterResponse> {
  const { data: sessionData } = await supabase.auth.getSession();
  let session = sessionData.session;
  if (isSessionExpiring(session)) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    if (refreshed.session) session = refreshed.session;
  }
  const accessToken = session?.access_token;
  if (!accessToken) throw new Error('Sign in to read this translation.');

  const args = {
    body: { translation, bookId, chapter },
    headers: { Authorization: `Bearer ${accessToken}` },
  };
  let result = await supabase.functions.invoke('bible-chapter', args);
  if (result.error && isTransientFetchError(result.error)) {
    await new Promise(resolve => setTimeout(resolve, 400));
    result = await supabase.functions.invoke('bible-chapter', args);
  }
  if (result.error) {
    throw new Error('Could not load this chapter.');
  }

  const data = result.data as ChapterResponse | null;
  if (!data || !Array.isArray(data.verses) || data.verses.length === 0) {
    throw new Error('Malformed chapter response');
  }
  return data;
}
