import assert from 'node:assert/strict';
import test from 'node:test';
import { groupLibraryItemsByTime } from '../lib/libraryTimeGroups.ts';

const now = new Date(2026, 8, 5, 12).getTime();
const day = 86400000;
const items = [2, 80, 0, 10, 50, 1].map(age => ({ id: age, savedAt: now - age * day }));

test('oldest first sorts across time sections as well as within each section', () => {
  const sections = groupLibraryItemsByTime(items, 'oldest', now);
  assert.deepEqual(sections.map(s => s.title), ['EARLIER', 'THIS MONTH', 'THIS WEEK', 'TODAY']);
  assert.deepEqual(sections.flatMap(s => s.data).map(item => item.id), [80, 50, 10, 2, 1, 0]);
});

test('newest first keeps the existing global chronology and empty results have no sections', () => {
  assert.deepEqual(groupLibraryItemsByTime(items, 'newest', now).flatMap(s => s.data).map(item => item.id), [0, 1, 2, 10, 50, 80]);
  assert.deepEqual(groupLibraryItemsByTime([], 'oldest', now), []);
  assert.deepEqual(items.map(item => item.id), [2, 80, 0, 10, 50, 1], 'sorting does not mutate the input');
});
