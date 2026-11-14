// Supabase Edge Function: merge-guest-account
//
// Merges a device-local guest snapshot into the authenticated permanent user.
// The client captures the snapshot before OAuth replaces the anonymous session.
//
// Modes:
// - linked:   the anonymous user was linked in place, so the user id is stable.
// - existing: OAuth signed into a different permanent account. The caller must
//             also prove ownership of the old anonymous session.
// - recovery: idempotent retry when the existing-account merge committed but
//             the response was lost after the anonymous account was deleted.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildInsightMergeRow } from './insightRow.ts';

type Mode = 'linked' | 'existing' | 'recovery';
type JsonObject = Record<string, unknown>;
// This project does not generate database types for Edge Functions. Keeping the
// service-role client unparameterized avoids falsely inferring every table row
// as `never`; every response is checked explicitly below.
// deno-lint-ignore no-explicit-any
type AdminClient = any;

const MAX_BODY_BYTES = 5_000_000;
const MAX_ITEMS_PER_COLLECTION = 5_000;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Missing Authorization header' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'Server is missing Supabase credentials' }, 500);
  }

  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return json({ error: 'Guest data is too large to merge automatically.' }, 413);
  }

  let body: JsonObject;
  try {
    body = JSON.parse(rawBody) as JsonObject;
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const mode = body.mode;
  const snapshot = body.snapshot;
  if (
    (mode !== 'linked' && mode !== 'existing' && mode !== 'recovery') ||
    !isObject(snapshot)
  ) {
    return json({ error: 'Invalid migration request' }, 400);
  }
  if (!validateSnapshotSize(snapshot)) {
    return json({ error: 'Guest data contains too many saved items to merge automatically.' }, 413);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user: targetUser }, error: targetError } = await userClient.auth.getUser();
  if (targetError || !targetUser || targetUser.is_anonymous) {
    return json({ error: 'A permanent account session is required.' }, 401);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  let guestUserId: string | null = null;

  if (mode === 'existing') {
    const guestAccessToken = body.guestAccessToken;
    if (typeof guestAccessToken !== 'string') {
      return json({ error: 'Guest proof is required.' }, 400);
    }

    const { data: { user: guestUser }, error: guestError } =
      await admin.auth.getUser(guestAccessToken);
    if (
      guestError ||
      !guestUser ||
      guestUser.is_anonymous !== true ||
      guestUser.id === targetUser.id
    ) {
      return json({ error: 'The guest session is invalid or no longer anonymous.' }, 401);
    }

    guestUserId = guestUser.id;
  }

  try {
    const mergedJourney = await mergeSnapshot({
      admin,
      targetUserId: targetUser.id,
      guestUserId,
      snapshot,
      preferGuestSettings: mode === 'linked',
    });

    if (guestUserId) {
      // Preserve ownership of support conversations while removing the obsolete
      // anonymous identity. AI quota rows intentionally are not transferred:
      // permanent accounts are not metered by the guest quota.
      const { error: supportError } = await admin
        .from('support_messages')
        .update({ user_id: targetUser.id })
        .eq('user_id', guestUserId);
      if (supportError) throw supportError;

      const { error: deleteError } = await admin.auth.admin.deleteUser(guestUserId);
      if (deleteError) throw deleteError;
    }

    return json({
      success: true,
      targetUserId: targetUser.id,
      journey: mergedJourney,
    });
  } catch (error) {
    console.error('[merge-guest-account] migration failed', error);
    return json({ error: 'Could not merge guest data. Please try again.' }, 500);
  }
});

async function mergeSnapshot(args: {
  admin: AdminClient;
  targetUserId: string;
  guestUserId: string | null;
  snapshot: JsonObject;
  preferGuestSettings: boolean;
}) {
  const {
    admin,
    targetUserId,
    guestUserId,
    snapshot,
    preferGuestSettings,
  } = args;
  const profile = isObject(snapshot.profile) ? snapshot.profile : null;
  const preferences = isObject(snapshot.preferences) ? snapshot.preferences : {};
  const progress = isObject(snapshot.progress) ? snapshot.progress : {};
  const library = isObject(snapshot.library) ? snapshot.library : {};
  const askHistory = asObjects(snapshot.askHistory);
  const guestJourney = normalizeJourneyState(snapshot.journey);

  const [
    targetProfileResult,
    targetPreferencesResult,
    targetProgressResult,
    targetHighlightsResult,
    targetNotesResult,
    targetReflectionsResult,
    targetInsightsResult,
    targetHistoryResult,
    targetFollowupsResult,
    targetJourneyResult,
  ] = await Promise.all([
    admin.from('profiles').select('*').eq('id', targetUserId).maybeSingle(),
    admin.from('user_preferences').select('*').eq('user_id', targetUserId).maybeSingle(),
    admin.from('reading_progress').select('*').eq('user_id', targetUserId).maybeSingle(),
    admin.from('highlights').select('*').eq('user_id', targetUserId),
    admin.from('notes').select('*').eq('user_id', targetUserId),
    admin.from('reflections').select('*').eq('user_id', targetUserId),
    admin.from('saved_insights').select('*').eq('user_id', targetUserId),
    admin.from('ask_history').select('*').eq('user_id', targetUserId),
    admin.from('ask_followups').select('*').eq('user_id', targetUserId),
    admin.from('journeys').select('state').eq('user_id', targetUserId).maybeSingle(),
  ]);
  for (const result of [
    targetProfileResult,
    targetPreferencesResult,
    targetProgressResult,
    targetHighlightsResult,
    targetNotesResult,
    targetReflectionsResult,
    targetInsightsResult,
    targetHistoryResult,
    targetFollowupsResult,
    targetJourneyResult,
  ]) {
    if (result.error) throw result.error;
  }

  const targetProfile = targetProfileResult.data as JsonObject | null;
  if (profile && (preferGuestSettings || !targetProfile?.completed_at)) {
    await requireSuccess(admin.from('profiles').upsert({
      id: targetUserId,
      display_name: stringValue(profile.name, 'Friend'),
      onboarding_reason: nullableString(profile.reason),
      onboarding_experience: nullableString(profile.experience),
      onboarding_needs: stringArray(profile.needs),
      custom_reason: nullableString(profile.customReason),
      custom_need: nullableString(profile.customNeed),
      completed_at: isoDate(profile.completedAt),
    }), 'profile');
  }

  const targetPreferences = targetPreferencesResult.data as JsonObject | null;
  if (preferGuestSettings || !targetPreferences) {
    const readerSettings = isObject(preferences.readerSettings) ? preferences.readerSettings : {};
    await requireSuccess(admin.from('user_preferences').upsert({
      user_id: targetUserId,
      bible_translation: stringValue(preferences.translation, 'kjv'),
      notification_preference: stringValue(preferences.notification, 'off'),
      reader_theme: stringValue(readerSettings.theme, 'light'),
      reader_font: stringValue(readerSettings.font, 'newsreader'),
      reader_font_size: numberValue(readerSettings.fontSize, 20),
      reader_line_spacing: numberValue(readerSettings.lineSpacing, 12),
      reader_layout: stringValue(readerSettings.layout, 'verses'),
    }), 'preferences');
  }

  if (preferGuestSettings || !targetProgressResult.data) {
    await requireSuccess(admin.from('reading_progress').upsert({
      user_id: targetUserId,
      book_id: stringValue(progress.bookId, 'genesis'),
      chapter: numberValue(progress.chapter, 1),
    }), 'reading progress');
  }

  await mergeHighlights(
    admin,
    targetUserId,
    guestUserId,
    asObjects(library.highlights),
    (targetHighlightsResult.data ?? []) as JsonObject[],
  );
  await mergeNotes(
    admin,
    targetUserId,
    guestUserId,
    asObjects(library.notes),
    (targetNotesResult.data ?? []) as JsonObject[],
  );
  await mergeClientIdCollection(
    admin,
    'reflections',
    targetUserId,
    guestUserId,
    asObjects(library.reflections),
    (targetReflectionsResult.data ?? []) as JsonObject[],
    reflectionRow,
  );
  await mergeClientIdCollection(
    admin,
    'saved_insights',
    targetUserId,
    guestUserId,
    asObjects(library.insights),
    (targetInsightsResult.data ?? []) as JsonObject[],
    buildInsightMergeRow,
  );
  await mergeAskHistory(
    admin,
    targetUserId,
    guestUserId,
    askHistory,
    (targetHistoryResult.data ?? []) as JsonObject[],
    (targetFollowupsResult.data ?? []) as JsonObject[],
  );

  const targetJourney = normalizeJourneyState(
    (targetJourneyResult.data as { state?: unknown } | null)?.state,
  );
  const mergedJourney = mergeJourneyStates(targetJourney, guestJourney);
  await requireSuccess(
    admin.from('journeys').upsert(
      { user_id: targetUserId, state: mergedJourney },
      { onConflict: 'user_id' },
    ),
    'journey',
  );

  return mergedJourney;
}

async function mergeHighlights(
  admin: AdminClient,
  userId: string,
  guestUserId: string | null,
  incoming: JsonObject[],
  existing: JsonObject[],
) {
  const existingByPlace = new Map(existing.map(item => [
    `${item.book_id}:${item.chapter}:${item.verse}:${item.translation}`,
    item,
  ]));
  const rows = incoming.flatMap(item => {
    const key = `${item.bookId}:${item.chapter}:${item.verse}:${item.translation}`;
    const current = existingByPlace.get(key);
    if (current && timestamp(current.saved_at) > timestamp(item.savedAt)) return [];
    const requestedClientId = stringValue(item.id, key);
    return [{
      client_id: collisionSafeClientId(
        existing,
        current,
        guestUserId,
        requestedClientId,
      ),
      user_id: userId,
      book_id: stringValue(item.bookId, ''),
      book_name: stringValue(item.bookName, ''),
      chapter: numberValue(item.chapter, 1),
      verse: numberValue(item.verse, 1),
      verse_end: nullableNumber(item.verseEnd),
      verse_text: stringValue(item.verseText, ''),
      color: stringValue(item.color, ''),
      translation: stringValue(item.translation, 'kjv'),
      saved_at: isoDate(item.savedAt),
    }];
  });
  if (rows.length) {
    await requireSuccess(
      admin.from('highlights').upsert(
        dedupeByConflictKey(
          rows,
          row => `${row.book_id}:${row.chapter}:${row.verse}:${row.translation}`,
          row => timestamp(row.saved_at),
        ),
        { onConflict: 'user_id,book_id,chapter,verse,translation' },
      ),
      'highlights',
    );
  }
}

async function mergeNotes(
  admin: AdminClient,
  userId: string,
  guestUserId: string | null,
  incoming: JsonObject[],
  existing: JsonObject[],
) {
  const existingByPlace = new Map(existing.map(item => [
    `${item.book_id}:${item.chapter}:${item.verse}:${item.translation}`,
    item,
  ]));
  const rows = incoming.flatMap(item => {
    const key = `${item.bookId}:${item.chapter}:${item.verse}:${item.translation}`;
    const current = existingByPlace.get(key);
    if (current && timestamp(current.saved_at) > timestamp(item.savedAt)) return [];
    const requestedClientId = stringValue(item.id, key);
    return [{
      client_id: collisionSafeClientId(
        existing,
        current,
        guestUserId,
        requestedClientId,
      ),
      user_id: userId,
      book_id: stringValue(item.bookId, ''),
      book_name: stringValue(item.bookName, ''),
      chapter: numberValue(item.chapter, 1),
      verse: numberValue(item.verse, 1),
      verse_end: nullableNumber(item.verseEnd),
      verse_numbers: positiveIntegerArray(item.verseNumbers),
      verse_text: stringValue(item.verseText, ''),
      note_text: stringValue(item.noteText, ''),
      translation: stringValue(item.translation, 'kjv'),
      saved_at: isoDate(item.savedAt),
    }];
  });
  if (rows.length) {
    await requireSuccess(
      admin.from('notes').upsert(
        dedupeByConflictKey(
          rows,
          row => `${row.book_id}:${row.chapter}:${row.verse}:${row.translation}`,
          row => timestamp(row.saved_at),
        ),
        { onConflict: 'user_id,book_id,chapter,verse,translation' },
      ),
      'notes',
    );
  }
}

async function mergeClientIdCollection(
  admin: AdminClient,
  table: 'reflections' | 'saved_insights',
  userId: string,
  guestUserId: string | null,
  incoming: JsonObject[],
  existing: JsonObject[],
  buildRow: (item: JsonObject, clientId: string, userId: string) => JsonObject,
) {
  const existingByClientId = new Map(existing.map(item => [String(item.client_id), item]));
  const rows = incoming.flatMap(item => {
    const originalId = stringValue(item.id, crypto.randomUUID());
    const current = existingByClientId.get(originalId);
    if (current && timestamp(current.saved_at) > timestamp(item.savedAt)) return [];
    const clientId = current
      ? originalId
      : collisionSafeClientId(existing, null, guestUserId, originalId);
    return [buildRow(item, clientId, userId)];
  });
  if (rows.length) {
    await requireSuccess(
      admin.from(table).upsert(
        dedupeByConflictKey(
          rows,
          row => String(row.client_id),
          row => timestamp(row.saved_at),
        ),
        { onConflict: 'user_id,client_id' },
      ),
      table,
    );
  }
}

async function mergeAskHistory(
  admin: AdminClient,
  userId: string,
  guestUserId: string | null,
  incoming: JsonObject[],
  existingHistory: JsonObject[],
  existingFollowups: JsonObject[],
) {
  const existingByClientId = new Map(existingHistory.map(item => [String(item.client_id), item]));
  const migratedClientIdByOriginal = new Map<string, string>();
  const historyRows = incoming.flatMap(item => {
    const originalId = stringValue(item.id, crypto.randomUUID());
    const current = existingByClientId.get(originalId);
    const clientId = current
      ? originalId
      : collisionSafeClientId(existingHistory, null, guestUserId, originalId);
    migratedClientIdByOriginal.set(originalId, clientId);
    if (current && timestamp(current.created_at) > timestamp(item.createdAt)) return [];
    return [{
      client_id: clientId,
      user_id: userId,
      question: stringValue(item.question, ''),
      answer: stringValue(item.answer, ''),
      passages: Array.isArray(item.passages) ? item.passages : [],
      translation: stringValue(item.translation, 'kjv'),
      created_at: isoDate(item.createdAt),
    }];
  });
  if (historyRows.length) {
    await requireSuccess(
      admin.from('ask_history').upsert(
        dedupeByConflictKey(
          historyRows,
          row => String(row.client_id),
          row => timestamp(row.created_at),
        ),
        { onConflict: 'user_id,client_id' },
      ),
      'ask history',
    );
  }

  const { data: targetHistory, error: historyError } = await admin
    .from('ask_history')
    .select('id,client_id')
    .eq('user_id', userId);
  if (historyError) throw historyError;
  const serverIdByClientId = new Map(
    (targetHistory ?? []).map((item: JsonObject) => [String(item.client_id), String(item.id)]),
  );

  const existingFollowupByClientId = new Map(
    existingFollowups.map(item => [String(item.client_id), item]),
  );
  const followupRows = incoming.flatMap(item => {
    const originalHistoryId = stringValue(item.id, '');
    const migratedHistoryId = migratedClientIdByOriginal.get(originalHistoryId) ?? originalHistoryId;
    const serverHistoryId = serverIdByClientId.get(migratedHistoryId);
    if (!serverHistoryId) return [];
    return asObjects(item.followUps).flatMap(followup => {
      const originalId = stringValue(followup.id, crypto.randomUUID());
      const current = existingFollowupByClientId.get(originalId);
      if (current && timestamp(current.created_at) > timestamp(followup.createdAt)) return [];
      return [{
        client_id: current
          ? originalId
          : collisionSafeClientId(existingFollowups, null, guestUserId, originalId),
        history_id: serverHistoryId,
        user_id: userId,
        question: stringValue(followup.question, ''),
        answer: stringValue(followup.answer, ''),
        passages: Array.isArray(followup.passages) ? followup.passages : [],
        created_at: isoDate(followup.createdAt),
      }];
    });
  });
  if (followupRows.length) {
    await requireSuccess(
      admin.from('ask_followups').upsert(
        dedupeByConflictKey(
          followupRows,
          row => String(row.client_id),
          row => timestamp(row.created_at),
        ),
        { onConflict: 'user_id,client_id' },
      ),
      'ask follow-ups',
    );
  }
}

function reflectionRow(item: JsonObject, clientId: string, userId: string): JsonObject {
  return {
    client_id: clientId,
    user_id: userId,
    book_id: stringValue(item.bookId, ''),
    book_name: stringValue(item.bookName, ''),
    chapter: numberValue(item.chapter, 1),
    chapter_text: stringValue(item.chapterText, ''),
    questions: stringArray(item.questions),
    answers: stringArray(item.answers),
    translation: stringValue(item.translation, 'kjv'),
    saved_at: isoDate(item.savedAt),
  };
}

function mergeJourneyStates(
  existing: JsonObject,
  guest: JsonObject,
): JsonObject {
  const existingActive = isObject(existing.active) ? existing.active : null;
  const guestActive = isObject(guest.active) ? guest.active : null;
  // The account's own in-progress plan always wins. The guest's active plan
  // fills an empty slot; if the account already has a plan going, the guest's
  // is paused (picking it again resumes it) rather than dropped. Completed
  // history and paused journeys are unioned, so no journey is ever lost.
  const active = existingActive ?? guestActive;

  const historyById = new Map<string, JsonObject>();
  for (const item of [...asObjects(existing.history), ...asObjects(guest.history)]) {
    const id = stringValue(item.id, crypto.randomUUID());
    const current = historyById.get(id);
    if (!current || timestamp(item.completedAt ?? item.createdAt) >=
      timestamp(current.completedAt ?? current.createdAt)) {
      historyById.set(id, item);
    }
  }

  const activeId = active ? stringValue(active.id, '') : '';
  const pausedById = new Map<string, JsonObject>();
  const guestActiveSetAside = guestActive && guestActive !== active ? [guestActive] : [];
  for (const item of [...asObjects(existing.paused), ...guestActiveSetAside, ...asObjects(guest.paused)]) {
    const id = stringValue(item.id, '');
    if (!id || id === activeId || historyById.has(id) || pausedById.has(id)) continue;
    pausedById.set(id, item);
  }
  const paused = [...pausedById.values()].slice(0, 12);

  return {
    version: 1,
    active,
    history: [...historyById.values()].sort(
      (a, b) => timestamp(b.completedAt ?? b.createdAt) -
        timestamp(a.completedAt ?? a.createdAt),
    ),
    // Left out when empty, matching the app's shape for a state without any.
    ...(paused.length ? { paused } : {}),
    updatedAt: Math.max(
      numberValue(existing.updatedAt, 0),
      numberValue(guest.updatedAt, 0),
      Date.now(),
    ),
  };
}

function normalizeJourneyState(value: unknown): JsonObject {
  if (!isObject(value)) return { version: 1, active: null, history: [], updatedAt: 0 };
  const paused = asObjects(value.paused);
  return {
    version: 1,
    active: isObject(value.active) ? value.active : null,
    history: asObjects(value.history),
    ...(paused.length ? { paused } : {}),
    updatedAt: numberValue(value.updatedAt, 0),
  };
}

// Postgres rejects an upsert whose batch contains two rows that resolve to the
// same ON CONFLICT target ("ON CONFLICT DO UPDATE command cannot affect row a
// second time"), which would 500 the entire merge. A guest snapshot can legally
// hold two items at one place (e.g. a single-verse highlight and a range
// highlight that share a start verse, which collide on
// user_id,book_id,chapter,verse,translation) or — defensively — two rows sharing
// a client_id. Collapse same-key rows to the newest before upserting.
function dedupeByConflictKey<T>(
  rows: T[],
  keyOf: (row: T) => string,
  timeOf: (row: T) => number,
): T[] {
  const byKey = new Map<string, T>();
  for (const row of rows) {
    const key = keyOf(row);
    const current = byKey.get(key);
    if (!current || timeOf(row) >= timeOf(current)) byKey.set(key, row);
  }
  return [...byKey.values()];
}

function collisionSafeClientId(
  existing: JsonObject[],
  rowBeingReplaced: JsonObject | null | undefined,
  guestUserId: string | null,
  requested: string,
): string {
  const collision = existing.find(item => item.client_id === requested);
  if (!collision || collision === rowBeingReplaced) return requested;
  return `guest:${guestUserId ?? 'linked'}:${requested}`;
}

function validateSnapshotSize(snapshot: JsonObject): boolean {
  const library = isObject(snapshot.library) ? snapshot.library : {};
  const collections = [
    library.highlights,
    library.notes,
    library.reflections,
    library.insights,
    snapshot.askHistory,
  ];
  return collections.every(
    value => !Array.isArray(value) || value.length <= MAX_ITEMS_PER_COLLECTION,
  );
}

async function requireSuccess(
  operation: PromiseLike<{ error: unknown }>,
  label: string,
): Promise<void> {
  const { error } = await operation;
  if (error) throw new Error(`${label} merge failed: ${JSON.stringify(error)}`);
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asObjects(value: unknown): JsonObject[] {
  return Array.isArray(value) ? value.filter(isObject) : [];
}

function stringValue(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
}

function positiveIntegerArray(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  const numbers = [...new Set(value)]
    .filter((item): item is number => typeof item === 'number' && Number.isInteger(item) && item > 0)
    .sort((a, b) => a - b);
  return numbers.length > 0 ? numbers : null;
}

function numberValue(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function nullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function timestamp(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function isoDate(value: unknown): string {
  const ms = timestamp(value);
  return new Date(ms > 0 ? ms : Date.now()).toISOString();
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
