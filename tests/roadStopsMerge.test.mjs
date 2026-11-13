import assert from 'node:assert/strict';
import test from 'node:test';

import {
  EMPTY_ROAD_STOPS,
  mergeRoadStops,
  normalizeRoadStops,
  roadStopsEqual,
  roadStopsFromRows,
  roadStopsToPush,
  parseTimestamp,
} from '../lib/journey/roadStopsMerge.ts';

const stops = (done = {}, read = {}) => ({ version: 1, done, read });

test('merge is a union: earliest finish wins, ticked passages add up', () => {
  const phone = stops({ 'mark:2:quiz': 200, 'mark:4:detour': 500 }, { 'mark:4:detour': ['jonah|1'] });
  const tablet = stops({ 'mark:2:quiz': 100, 'mark:6:quiz': 300 }, { 'mark:4:detour': ['jonah|2'] });
  const merged = mergeRoadStops(phone, tablet);
  assert.deepEqual(merged.done, { 'mark:2:quiz': 100, 'mark:4:detour': 500, 'mark:6:quiz': 300 });
  assert.deepEqual(merged.read['mark:4:detour'].sort(), ['jonah|1', 'jonah|2']);
  assert.ok(roadStopsEqual(merged, mergeRoadStops(tablet, phone)), 'order does not matter');
});

test('merging a copy into itself changes nothing', () => {
  const a = stops({ 'acts:5:quiz': 1 }, { 'acts:8:detour': ['isaiah|53'] });
  assert.ok(roadStopsEqual(mergeRoadStops(a, a), a));
  assert.ok(roadStopsEqual(mergeRoadStops(a, EMPTY_ROAD_STOPS), a));
});

test('push sends only what the server lacks', () => {
  const remote = stops({ 'mark:2:quiz': 100 }, { 'mark:4:detour': ['jonah|1'] });
  assert.deepEqual(roadStopsToPush(remote, remote), [], 'a clean sync sends nothing');

  const local = stops(
    { 'mark:2:quiz': 100, 'mark:6:quiz': 300 },
    { 'mark:4:detour': ['jonah|1', 'jonah|2'] },
  );
  const push = roadStopsToPush(local, remote);
  assert.deepEqual(push.map(p => p.key).sort(), ['mark:4:detour', 'mark:6:quiz']);
  assert.deepEqual(push.find(p => p.key === 'mark:6:quiz'), { key: 'mark:6:quiz', doneAt: 300, read: [] });
});

test('an earlier local finish is pushed, a later one is not', () => {
  const remote = stops({ 'mark:2:quiz': 200 });
  assert.equal(roadStopsToPush(stops({ 'mark:2:quiz': 100 }), remote).length, 1);
  assert.equal(roadStopsToPush(stops({ 'mark:2:quiz': 300 }), remote).length, 0);
});

test('rows from the table round-trip into the device shape', () => {
  const parsed = roadStopsFromRows([
    { stop_key: 'mark:2:quiz', done_at: '2026-11-13T10:00:00.000Z', read_keys: [] },
    { stop_key: 'mark:4:detour', done_at: null, read_keys: ['jonah|1'] },
  ]);
  assert.deepEqual(parsed.done, { 'mark:2:quiz': Date.parse('2026-11-13T10:00:00.000Z') });
  assert.deepEqual(parsed.read, { 'mark:4:detour': ['jonah|1'] });
});

test('normalize drops junk and duplicate ticks', () => {
  const parsed = normalizeRoadStops({
    version: 1,
    done: { ok: 5, bad: 'x', zero: 0, '': 3 },
    read: { d: ['a', 'a', 2, 'b'], empty: [] },
  });
  assert.deepEqual(parsed.done, { ok: 5 });
  assert.deepEqual(parsed.read, { d: ['a', 'b'] });
  assert.deepEqual(normalizeRoadStops({ version: 2 }), EMPTY_ROAD_STOPS);
});

test('server timestamps parse in every shape Postgres sends', () => {
  const ms = Date.parse('2026-11-13T10:00:32.654Z');
  assert.equal(parseTimestamp('2026-11-13T10:00:32.654+00:00'), ms);
  assert.equal(parseTimestamp('2026-11-13T10:00:32.654321+00:00'), ms);
  assert.equal(parseTimestamp('2026-11-13 10:00:32.654321+00:00'), ms);
  assert.equal(parseTimestamp('2026-11-13 10:00:32.654+00'), ms);
  assert.ok(Number.isNaN(parseTimestamp('not a date')));
});
