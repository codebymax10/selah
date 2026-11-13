import type { Journey, JourneyDay, JourneyState } from './journey/types';
import { MAX_PAUSED, pausedOf, withPaused } from './journey/pausedJourneys.ts';

export function nextJourneyUpdatedAt(previous: number, now = Date.now()): number {
  return Math.max(now, previous + 1);
}

// Postgres jsonb reorders object keys (shortest first), so the copy the server
// echoes back never matches the device's copy byte for byte. Comparing raw
// JSON.stringify output made identical states look different and the sync
// retried forever. Serialize with sorted keys so only content counts.
function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    const source = v as Record<string, unknown>;
    return Object.fromEntries(Object.keys(source).sort().map(key => [key, source[key]]));
  });
}

export function journeyStatesEqual(left: JourneyState, right: JourneyState): boolean {
  return stableStringify(left) === stableStringify(right);
}

export function isEmptyJourneyState(state: JourneyState): boolean {
  return state.active === null && state.history.length === 0 && pausedOf(state).length === 0;
}

function mergeDayCopies(
  older: JourneyDay,
  newer: JourneyDay,
): JourneyDay {
  const completedAt = Math.max(older.completedAt ?? 0, newer.completedAt ?? 0) || undefined;
  return {
    ...older,
    ...newer,
    completed: older.completed || newer.completed,
    ...(completedAt === undefined ? {} : { completedAt }),
    explanation: newer.explanation ?? older.explanation,
    reflection: newer.reflection ?? older.reflection,
    prayer: newer.prayer ?? older.prayer,
    ...((older.readDone || newer.readDone) ? {
      readDone: [...new Set([...(newer.readDone ?? []), ...(older.readDone ?? [])])],
    } : {}),
  };
}

function mergeJourneyCopies(
  older: Journey,
  newer: Journey,
): Journey {
  const olderDays = new Map(older.days.map(day => [day.index, day]));
  const newerIndexes = new Set(newer.days.map(day => day.index));
  const days = newer.days.map(day => {
    const oldDay = olderDays.get(day.index);
    return oldDay ? mergeDayCopies(oldDay, day) : day;
  });
  for (const day of older.days) {
    if (!newerIndexes.has(day.index)) days.push(day);
  }
  days.sort((left, right) => left.index - right.index);

  const completedAt = Math.max(older.completedAt ?? 0, newer.completedAt ?? 0) || undefined;
  return {
    ...older,
    ...newer,
    // Mixed catalogue versions can reintroduce older authored fields. Recheck
    // once after merging rather than inheriting a stamp from only one copy.
    ...((older.starterRefreshVersion !== undefined || newer.starterRefreshVersion !== undefined) ? {
      starterRefreshVersion: older.starterRefreshVersion === newer.starterRefreshVersion
        ? newer.starterRefreshVersion : undefined,
    } : {}),
    days,
    ...(completedAt === undefined ? {} : { completedAt }),
  };
}

function contentWithoutRevision(state: JourneyState) {
  return stableStringify({ active: state.active, history: state.history, paused: pausedOf(state) });
}

/**
 * Merge independently edited copies of the same journey state.
 *
 * Empty states with a real revision are clear tombstones and use LWW so an old
 * device cannot resurrect the cleared journey. Non-empty states keep the newer
 * active-journey decision while unioning completed history. If both devices are
 * editing the same active journey, optional day content and completion flags are
 * combined instead of dropping one device's prayer/reflection/completion.
 */
export function mergeJourneyStates(
  local: JourneyState,
  remote: JourneyState,
  now = Date.now(),
): JourneyState {
  const localEmpty = isEmptyJourneyState(local);
  const remoteEmpty = isEmptyJourneyState(remote);
  if (localEmpty && local.updatedAt > 0 && local.updatedAt >= remote.updatedAt) return local;
  if (remoteEmpty && remote.updatedAt > 0 && remote.updatedAt >= local.updatedAt) return remote;

  const localIsNewer = local.updatedAt >= remote.updatedAt;
  const newer = localIsNewer ? local : remote;

  let active = newer.active;
  if (local.active && remote.active && local.active.id === remote.active.id) {
    active = localIsNewer
      ? mergeJourneyCopies(remote.active, local.active)
      : mergeJourneyCopies(local.active, remote.active);
  }

  const historyById = new Map<string, Journey>();
  for (const journey of [...local.history, ...remote.history]) {
    const existing = historyById.get(journey.id);
    if (!existing) {
      historyById.set(journey.id, journey);
      continue;
    }
    const journeyIsNewer =
      (journey.completedAt ?? journey.createdAt) >=
      (existing.completedAt ?? existing.createdAt);
    historyById.set(
      journey.id,
      journeyIsNewer
        ? mergeJourneyCopies(existing, journey)
        : mergeJourneyCopies(journey, existing),
    );
  }

  // A copy in history means another device completed it. Fold EVERY still-active
  // copy into the completed one — including a side whose active journey lost the
  // newer-wins decision above, which is what happens when device B finishes the
  // journey while device A holds an unsynced reflection or prayer on it. Reading
  // only the surviving `active` dropped A's writing on the floor. Then keep the
  // richer merged history copy and do not revive the journey as active.
  for (const candidate of [local.active, remote.active]) {
    if (!candidate) continue;
    const completed = historyById.get(candidate.id);
    if (!completed) continue;
    historyById.set(candidate.id, mergeJourneyCopies(candidate, completed));
  }
  if (active && historyById.has(active.id)) active = null;

  if (active && active.days.length > 0 && active.days.every(day => day.completed)) {
    const completedAt = Math.max(
      active.completedAt ?? 0,
      ...active.days.map(day => day.completedAt ?? 0),
    ) || Math.max(local.updatedAt, remote.updatedAt, active.createdAt);
    historyById.set(active.id, { ...active, completedAt });
    active = null;
  }

  const history = [...historyById.values()].sort(
    (left, right) =>
      (right.completedAt ?? right.createdAt) - (left.completedAt ?? left.createdAt),
  );
  // Paused journeys: the union of both sides (the newer side's copy first, so
  // its order and edits lead), minus anything now active or finished.
  const newerPaused = pausedOf(newer);
  const olderPaused = pausedOf(localIsNewer ? remote : local);
  const olderById = new Map(olderPaused.map(journey => [journey.id, journey]));
  const pausedList: Journey[] = [];
  const seen = new Set<string>();
  for (const journey of [...newerPaused, ...olderPaused]) {
    if (seen.has(journey.id)) continue;
    seen.add(journey.id);
    if (journey.id === active?.id || historyById.has(journey.id)) continue;
    const older = olderById.get(journey.id);
    pausedList.push(older && older !== journey ? mergeJourneyCopies(older, journey) : journey);
  }
  // A stale device may still hold, as its active journey, one the other device
  // has since paused; fold that copy's progress into the paused one.
  for (const candidate of [local.active, remote.active]) {
    if (!candidate) continue;
    const at = pausedList.findIndex(journey => journey.id === candidate.id);
    if (at >= 0 && pausedList[at] !== candidate) pausedList[at] = mergeJourneyCopies(candidate, pausedList[at]);
  }
  // A paused copy carries progress the active copy may lack (the other
  // device read a day before resuming it here): fold it into the active one.
  if (active) {
    for (const journey of [...newerPaused, ...olderPaused]) {
      if (journey.id === active.id) active = mergeJourneyCopies(journey, active);
    }
  }
  const merged: JourneyState = withPaused({
    version: 1,
    active,
    history,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
  }, pausedList.slice(0, MAX_PAUSED));

  // If the merge is exactly one side, retain that side's revision. Otherwise
  // stamp a strictly newer revision so the combined copy can be conditionally
  // committed without tying the server row's current version.
  const mergedContent = contentWithoutRevision(merged);
  if (mergedContent === contentWithoutRevision(local)) return local;
  if (mergedContent === contentWithoutRevision(remote)) return remote;
  return {
    ...merged,
    updatedAt: nextJourneyUpdatedAt(Math.max(local.updatedAt, remote.updatedAt), now),
  };
}
