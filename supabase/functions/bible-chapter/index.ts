// Supabase Edge Function: bible-chapter
//
// Proxy + permanent cache for licensed api.bible translations (NIV / NLT).
// The client sends its own bookId/chapter/translation; this function owns the
// api.bible key, the bibleId/OSIS mapping, and the parse. Every chapter is
// fetched upstream once ever, cached in bible_chapters, and served from
// Postgres after that — the Starter key's 5,000 calls/month quota is shared
// across all users, so caching must live server-side.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { API_BIBLE_IDS, BOOKS } from './books.ts';
import { parseChapter, type BibleVerse, type ChapterBlock } from './parse.ts';

const UPSTREAM_TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 2_000;
// Upstream (cache-miss) fetches. The Starter key allows 5,000 calls a month for
// ALL users, and anonymous sessions are free to mint. Real use is ~15 a day, so
// the daily cap is sized for a launch spike (a flat 160/day once turned a busy
// day into "unavailable" for everyone) and the MONTHLY cap is what keeps the
// plan from being exceeded. The per-user cap just stops one session from eating
// the day's budget. Cache hits are free.
const USER_DAILY_UPSTREAM_LIMIT = 60;
const GLOBAL_DAILY_UPSTREAM_LIMIT = 400;
const GLOBAL_MONTHLY_UPSTREAM_LIMIT = 4_800;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(req, { error: 'Missing Authorization header' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const apiBibleKey = Deno.env.get('API_BIBLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !apiBibleKey) {
    return json(req, { error: 'Server is missing required credentials' }, 500);
  }

  // Any valid session may read scripture — guests are real anonymous sessions.
  // The auth bar exists so the proxy (and the licensed text behind it) is never
  // an open public endpoint.
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return json(req, { error: 'Invalid or expired session' }, 401);

  let body: { translation?: unknown; bookId?: unknown; chapter?: unknown; prefetch?: unknown };
  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return json(req, { error: 'Request too large' }, 413);
    }
    body = JSON.parse(rawBody);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json(req, { error: 'Invalid request body' }, 400);
    }
  } catch {
    return json(req, { error: 'Invalid JSON body' }, 400);
  }

  const translation = typeof body.translation === 'string' ? body.translation : '';
  const bookId = typeof body.bookId === 'string' ? body.bookId : '';
  const chapter = typeof body.chapter === 'number' ? body.chapter : NaN;
  // Speculative warming (every day of a plan, the reader's neighbours) is
  // served from the cache only. It never spends an upstream call or a slot of
  // the daily caps — a few readers opening fresh custom plans on a cold cache
  // would otherwise burn the global budget on chapters nobody reads.
  const prefetch = body.prefetch === true;

  // Own keys only: an inherited name like "constructor" must not pass as a
  // book and spend upstream quota on a request api.bible can only reject.
  const bibleId = Object.hasOwn(API_BIBLE_IDS, translation) ? API_BIBLE_IDS[translation] : undefined;
  if (!bibleId) return json(req, { error: 'Unsupported translation' }, 400);
  const book = Object.hasOwn(BOOKS, bookId) ? BOOKS[bookId] : undefined;
  if (!book) return json(req, { error: 'Unknown book' }, 400);
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
    return json(req, { error: 'Invalid chapter' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);

  const { data: cached, error: cacheError } = await admin
    .from('bible_chapters')
    .select('verses, copyright, blocks')
    .eq('translation', translation)
    .eq('book_id', bookId)
    .eq('chapter', chapter)
    .maybeSingle();
  if (cacheError) {
    console.error(`[bible-chapter] cache read failed: ${cacheError.message}`);
  }
  // Rows cached before the paragraph structure existed have blocks = null;
  // treat them as a miss so they self-heal on next read (one upstream fetch
  // each, then permanent again) instead of purging the whole cache.
  if (cached && Array.isArray(cached.blocks)) {
    return json(req, {
      verses: cached.verses,
      blocks: cached.blocks,
      translation_id: translation,
      copyright: cached.copyright ?? undefined,
    }, 200);
  }

  if (prefetch) return json(req, { error: 'Not cached', prefetch: true }, 404);

  // Cache miss — count it before spending an upstream call. A failing counter
  // (e.g. the migration not yet applied) logs and lets the fetch through rather
  // than taking NIV/NLT down for everyone.
  const today = new Date().toISOString().slice(0, 10);
  // Month-to-date total. Not atomic with the daily counter, so a burst can
  // overshoot by a few calls — the 200-call margin under the plan absorbs that.
  const { data: monthRows, error: monthError } = await admin
    .from('chapter_fetch_global_usage')
    .select('count')
    .gte('day', `${today.slice(0, 7)}-01`);
  if (monthError) {
    console.error(`[bible-chapter] monthly usage read failed: ${monthError.message}`);
  } else {
    const monthTotal = (monthRows ?? []).reduce((sum, row) => sum + (Number(row.count) || 0), 0);
    if (monthTotal >= GLOBAL_MONTHLY_UPSTREAM_LIMIT) {
      console.warn(`[bible-chapter] monthly upstream cap reached for ${translation} ${bookId} ${chapter}`);
      return json(req, { error: 'This chapter isn’t available right now. Please try again later.' }, 429);
    }
  }
  const { data: quota, error: quotaError } = await admin.rpc('consume_chapter_fetch_quota', {
    p_user_id: user.id,
    p_day: today,
    p_user_limit: USER_DAILY_UPSTREAM_LIMIT,
    p_global_limit: GLOBAL_DAILY_UPSTREAM_LIMIT,
  });
  if (quotaError) {
    console.error(`[bible-chapter] quota check failed: ${quotaError.message}`);
  } else if (quota !== 'ok') {
    console.warn(`[bible-chapter] upstream cap reached (${quota}) for ${translation} ${bookId} ${chapter}`);
    return json(req, { error: 'This chapter isn’t available right now. Please try again later.' }, 429);
  }

  // Fetch from api.bible. Notes and chapter numbers are stripped
  // upstream; section titles are kept (they become heading blocks for the
  // reader's paragraph layout). Verse numbers MUST be included: NLT poetry paragraphs
  // carry no per-text-node verseId, so the "verse" milestone tags the numbers
  // produce are the only marker of where such a verse begins (see parse.ts —
  // without them live NLT Gen 1:27 has no marker at all and vanishes).
  const upstreamUrl =
    `https://rest.api.bible/v1/bibles/${bibleId}/chapters/${book.osis}.${chapter}` +
    '?content-type=json&include-notes=false&include-titles=true' +
    '&include-chapter-numbers=false&include-verse-numbers=true&include-verse-spans=false';

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      headers: { 'api-key': apiBibleKey },
    });
  } catch (error) {
    console.error(`[bible-chapter] upstream fetch failed: ${error instanceof Error ? error.message : String(error)}`);
    return json(req, { error: 'Could not reach the scripture provider. Please try again.' }, 502);
  }
  if (!upstream.ok) {
    const detail = await upstream.text().catch(() => upstream.statusText);
    console.error(`[bible-chapter] upstream ${upstream.status}: ${detail.slice(0, 300)}`);
    return json(req, { error: 'Could not load this chapter. Please try again.' }, 502);
  }

  let verses: BibleVerse[];
  let blocks: ChapterBlock[];
  let copyright: string | null = null;
  let fumsToken: string | null = null;
  try {
    const payload = await upstream.json() as {
      data?: { content?: unknown; copyright?: unknown };
      meta?: { fumsToken?: unknown };
    };
    ({ verses, blocks } = parseChapter(payload.data?.content, book.name, chapter));
    copyright = typeof payload.data?.copyright === 'string' ? payload.data.copyright.trim() : null;
    fumsToken = typeof payload.meta?.fumsToken === 'string' ? payload.meta.fumsToken : null;
  } catch {
    return json(req, { error: 'Malformed response from the scripture provider.' }, 502);
  }
  if (verses.length === 0) {
    console.error(`[bible-chapter] parsed zero verses for ${translation} ${bookId} ${chapter}`);
    return json(req, { error: 'Could not load this chapter. Please try again.' }, 502);
  }

  // FUMS usage beacon (api.bible compliance) — fire-and-forget; a failure must
  // never block the reader.
  if (fumsToken) {
    fetch(`https://fums.api.bible/f3?t=${encodeURIComponent(fumsToken)}`).catch(() => {});
  }

  // A lost upsert race just means two identical writes; last one wins harmlessly.
  const { error: writeError } = await admin
    .from('bible_chapters')
    .upsert({ translation, book_id: bookId, chapter, verses, blocks, copyright });
  if (writeError) {
    console.error(`[bible-chapter] cache write failed: ${writeError.message}`);
  }

  return json(req, {
    verses,
    blocks,
    translation_id: translation,
    copyright: copyright ?? undefined,
  }, 200);
});

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin');
  const configured = (Deno.env.get('AI_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  const allowedOrigin = origin && configured.includes(origin) ? origin : '';
  return {
    ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function json(req: Request, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(req) },
  });
}
