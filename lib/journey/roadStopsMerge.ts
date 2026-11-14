// Pure helpers for the road's special stops (quizzes and detours), kept free of
// React Native imports so the sync rules can be unit-tested in plain Node.
//
// The data only ever grows: a stop, once done, stays done (the earliest finish
// wins), and a detour's ticked passages only add up. So merging two copies is a
// union with no conflicts, the same model as the streak's active days.

export const ROAD_STOPS_KEY = 'selah_road_stops_v1';

export type RoadStops = {
  version: 1;
  /** Stop key → when it was finished (ms). */
  done: Record<string, number>;
  /** Detour stop key → passageReadKey() of each passage ticked in the reader. */
  read: Record<string, string[]>;
};

/** One row of the `road_stops` table. */
export type RoadStopRow = {
  stop_key: string;
  done_at: string | null;
  read_keys: string[] | null;
};

/** One stop as sent to the `merge_road_stops` RPC. */
export type RoadStopPush = {
  key: string;
  doneAt: number | null;
  read: string[];
};

export const EMPTY_ROAD_STOPS: RoadStops = { version: 1, done: {}, read: {} };

const MAX_KEY_LENGTH = 64;
const MAX_READ_KEYS = 50;

function validKey(key: string): boolean {
  return key.length > 0 && key.length <= MAX_KEY_LENGTH;
}

export function normalizeRoadStops(value: unknown): RoadStops {
  if (!value || typeof value !== 'object') return EMPTY_ROAD_STOPS;
  const v = value as Partial<RoadStops>;
  if (v.version !== 1) return EMPTY_ROAD_STOPS;
  const done: Record<string, number> = {};
  for (const [k, t] of Object.entries(v.done ?? {})) {
    if (validKey(k) && typeof t === 'number' && Number.isFinite(t) && t > 0) done[k] = t;
  }
  const read: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(v.read ?? {})) {
    if (!validKey(k) || !Array.isArray(list)) continue;
    const keys = [...new Set(list.filter((x): x is string => typeof x === 'string' && x.length > 0))];
    if (keys.length) read[k] = keys.slice(0, MAX_READ_KEYS);
  }
  return { version: 1, done, read };
}

/** Union of two copies: earliest finish per stop, every ticked passage. */
export function mergeRoadStops(a: RoadStops, b: RoadStops): RoadStops {
  const done: Record<string, number> = { ...a.done };
  for (const [k, t] of Object.entries(b.done)) done[k] = done[k] ? Math.min(done[k], t) : t;
  const read: Record<string, string[]> = { ...a.read };
  for (const [k, list] of Object.entries(b.read)) {
    read[k] = [...new Set([...(read[k] ?? []), ...list])].slice(0, MAX_READ_KEYS);
  }
  return { version: 1, done, read };
}

export function roadStopsEqual(a: RoadStops, b: RoadStops): boolean {
  const doneKeys = Object.keys(a.done);
  if (doneKeys.length !== Object.keys(b.done).length) return false;
  if (doneKeys.some(k => a.done[k] !== b.done[k])) return false;
  const readKeys = Object.keys(a.read);
  if (readKeys.length !== Object.keys(b.read).length) return false;
  return readKeys.every(k => {
    const left = a.read[k];
    const right = b.read[k];
    if (!right || left.length !== right.length) return false;
    const set = new Set(right);
    return left.every(x => set.has(x));
  });
}

/**
 * A Postgres timestamptz as ms. Postgres can send microseconds
 * ("…:32.654321+00:00") or a space before the time; not every JS engine
 * parses those, and a failed parse would drop a finished stop. Trim to
 * milliseconds and use the ISO "T" first.
 */
export function parseTimestamp(value: string): number {
  const iso = value
    .trim()
    .replace(' ', 'T')
    .replace(/(\.\d{3})\d+/, '$1')
    .replace(/([+-]\d{2})$/, '$1:00');
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : NaN;
}

export function roadStopsFromRows(rows: RoadStopRow[]): RoadStops {
  const done: Record<string, number> = {};
  const read: Record<string, string[]> = {};
  for (const row of rows) {
    if (typeof row.stop_key !== 'string') continue;
    const t = row.done_at ? parseTimestamp(row.done_at) : NaN;
    if (Number.isFinite(t) && t > 0) done[row.stop_key] = t;
    if (Array.isArray(row.read_keys) && row.read_keys.length) read[row.stop_key] = row.read_keys;
  }
  return normalizeRoadStops({ version: 1, done, read });
}

/**
 * The stops the server is missing something for: a finish it doesn't have (or
 * has later than ours), or a ticked passage it lacks. Empty when the server is
 * already up to date, so a clean sync sends nothing.
 */
export function roadStopsToPush(local: RoadStops, remote: RoadStops): RoadStopPush[] {
  const keys = new Set([...Object.keys(local.done), ...Object.keys(local.read)]);
  const out: RoadStopPush[] = [];
  for (const key of keys) {
    const doneAt = local.done[key] ?? null;
    const remoteDone = remote.done[key];
    const doneMissing = doneAt != null && (remoteDone == null || doneAt < remoteDone);
    const remoteRead = new Set(remote.read[key] ?? []);
    const read = local.read[key] ?? [];
    const readMissing = read.some(x => !remoteRead.has(x));
    if (doneMissing || readMissing) out.push({ key, doneAt, read });
  }
  return out;
}
