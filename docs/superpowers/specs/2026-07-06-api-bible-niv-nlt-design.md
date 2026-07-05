# NIV + NLT via api.bible — Design

**Date:** 2026-07-06
**Status:** Approved (design discussed and validated live against the api.bible account)

## Goal

Add NIV and NLT as selectable translations. They are copyrighted texts served by
api.bible (scripture.api.bible / rest.api.bible), which requires an API key.
All existing translations keep using the keyless bible-api.com exactly as today.

## Verified facts (tested live with the project's api.bible key)

- Key has access to **NIV 2011** (`78a9f6124f344018-01`) and **NLT**
  (`d6e14a625393b4da-01`) plus open-access Bibles.
- Endpoint: `GET https://rest.api.bible/v1/bibles/{bibleId}/chapters/{OSIS}.{n}`
  with header `api-key: <key>`.
- With `content-type=json&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=false`,
  every text node carries `attrs.verseId` (e.g. `PSA.23.2`). Grouping text nodes
  by verseId yields clean per-verse text for both prose (Gen 1) and poetry
  (Ps 23) — verified against real responses.
- Response `data.copyright` holds the publisher notice (must be displayed).
- Response `meta.fumsToken` is the usage beacon token (fire-and-forget GET to
  `https://fums.api.bible/f3?t=<token>`).
- Quota: **Starter plan, 5,000 calls/month, non-commercial**, shared across all
  users of the key. This drives the server-side cache decision.

## Architecture (decided: Supabase proxy + permanent cache)

Client never talks to api.bible and never holds the key.

```
app (niv/nlt) ──> edge fn bible-chapter ──> bible_chapters table (hit? return)
                                   └─ miss ─> rest.api.bible ─> parse ─> insert ─> return
app (all other translations) ──> bible-api.com  (unchanged)
```

Each chapter is fetched from api.bible **once ever** across the whole user
base (~2,400 calls to exhaust both catalogs), then served from Postgres.

## Components

### 1. `constants/BibleBooks.ts`

- Add to `BIBLE_TRANSLATIONS` (both `scope: 'all'`, `featured: true`):
  - `{ label: 'NIV', value: 'niv', name: 'New International Version', description: 'Most-read modern translation' }`
  - `{ label: 'NLT', value: 'nlt', name: 'New Living Translation', description: 'Natural, easy-to-read wording' }`
- `Translation` type, picker UI, `translationSupportsBook` follow automatically.

### 2. Migration: `bible_chapters` table

- Columns: `translation text`, `book_id text` (app id, e.g. `genesis`),
  `chapter int`, `verses jsonb` (the app's `BibleVerse[]`), `copyright text`,
  `fetched_at timestamptz default now()`.
- PK `(translation, book_id, chapter)`.
- RLS enabled, **no policies** — service-role only. Clients must go through the
  edge function; licensed text is never an open public endpoint.

### 3. Edge function `supabase/functions/bible-chapter/`

- `POST { translation: 'niv'|'nlt', bookId, chapter }` →
  `{ verses: BibleVerse[], translation_id, copyright }` (drop-in for the
  client's `ChapterResponse`).
- Auth: same bar as `openrouter-chat` — valid Supabase session required
  (guest anonymous sessions qualify).
- Owns all api.bible knowledge: bibleId map, app-bookId→OSIS map (66 books),
  JSON content parser (group text nodes by `verseId`; join fragments with a
  space; verse number = last segment of verseId).
- Flow: validate input → SELECT cache → hit: return → miss: fetch upstream
  (10s timeout) → parse → INSERT (upsert; a lost race is harmless) → fire FUMS
  beacon (fire-and-forget) → return. Upstream failure → 502; client shows its
  existing error state.
- Secret: `API_BIBLE_KEY` via `supabase secrets set` (new name, no collision
  with `OPENROUTER_API_KEY` / `APPLE_*`).

### 4. Client `lib/bibleApi.ts`

- `fetchChapterFromNetwork` branches: api.bible translations → invoke
  `bible-chapter` (authenticated fetch, same pattern as `lib/openRouterProxy.ts`);
  everything else → bible-api.com as today.
- Memory cache, disk cache, request coalescing, prefetch, `usePassageText`,
  journeys: unchanged (all keyed by translation already).
- `ChapterResponse` gains optional `copyright?: string`.

### 5. Reader copyright line

- Bible tab chapter view renders `copyright` as a small muted line after the
  last verse when present (api.bible translations only). Wrappable text →
  `WrapText`.

## Edge cases

- NIV omits some verses (e.g. Matt 17:21): verse-number gaps already tolerated
  by `sliceVerses` / consumers.
- Merged verses (verseId ranges): take the first verse number; `verseOrgIds`
  ignored.
- No bundled seed for niv/nlt — first open fetches (spinner acceptable).
- Psalm superscriptions: api.bible starts at verse 1; no verse 0 handling needed.

## Testing

- Unit test (node runner, as used elsewhere in `lib/`) for the parser against
  captured fixtures: Gen 1 (prose) and Ps 23 (poetry).
- Post-deploy: curl the edge function (anon-session recipe from
  `docs`/memory), then in-app: NIV + NLT → Gen 1, Ps 23, John 3; verify verse
  alignment, copyright line, disk-cache reopen.

## Known trade-offs (accepted)

- **NIV has no commercial license path on api.bible.** When the paywall ships,
  NIV must be dropped or licensed directly with Biblica; NLT can move to a paid
  api.bible plan (~$10/mo).
- FUMS fires per upstream fetch, not per cached view — pragmatic, not
  letter-perfect compliance.
- 5,000/month quota is effectively retired by the permanent server cache.

## Deploy steps (after implementation)

1. `supabase secrets set API_BIBLE_KEY=<key>`
2. `supabase db push` (new migration)
3. `supabase functions deploy bible-chapter`
