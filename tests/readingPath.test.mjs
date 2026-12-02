import assert from 'node:assert/strict';
import test from 'node:test';

import './helpers/aliasHooks.mjs';

globalThis.__DEV__ = false;
const { buildJourneyFromStarter } = await import('../constants/StarterJourneys.ts');
const { READING_PATH } = await import('../constants/bookJourneys/path.ts');
const { buildReadingPath } = await import('../lib/journey/readingPath.ts');

const node = (view, key) => view.sections.flatMap(s => s.nodes).find(n => n.key === key);

test('a new reader starts at Mark 1, with the rest of the road ahead', () => {
  const view = buildReadingPath(null, []);
  assert.equal(view.currentKey, 'mark:1');
  assert.equal(view.restingUntilTomorrow, false);
  assert.equal(node(view, 'mark:1').state, 'current');
  assert.equal(node(view, 'mark:2').state, 'locked');
  assert.equal(node(view, 'mark:1:quiz').state, 'locked');
  assert.equal(node(view, 'mark:milestone').state, 'locked');
  assert.equal(view.sections[0].state, 'current');
  assert.equal(view.sections[1].state, 'upcoming');
});

test('the active book journey drives the road', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  journey.days[0] = { ...journey.days[0], completed: true, completedAt: Date.now() - 3 * 86400000 };
  const view = buildReadingPath(journey, []);
  assert.equal(node(view, 'mark:1').state, 'done');
  // Mark 1 is four short days: the second is its own stop.
  assert.equal(view.currentKey, 'mark:1.9');
  assert.equal(node(view, 'mark:1.9').dayIndex, 1);
  assert.equal(node(view, 'mark:1.9').label, 'Mark 1:9–20');
  // The chapter counts once its last part is read.
  assert.equal(view.sections[0].chaptersDone, 0);
  assert.equal(view.sections[0].chapterCount, 16);
  assert.equal(view.sections[0].isActive, true);
});

test('a chapter read today rests the road until tomorrow', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  journey.days[0] = { ...journey.days[0], completed: true, completedAt: Date.now() };
  const view = buildReadingPath(journey, []);
  assert.equal(view.restingUntilTomorrow, true);
  assert.equal(view.currentKey, 'mark:1.9');
  // The chapter just finished is marked as read today; nothing else is.
  assert.equal(view.readTodayKey, 'mark:1');
  assert.equal(node(view, 'mark:1').readToday, true);
  assert.equal(node(view, 'mark:1.9').readToday, false);
  // The light and today's card stay on the chapter just finished.
  assert.equal(view.lampKey, 'mark:1');
});

test('a chapter read on an earlier day is not marked as read today', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  journey.days[0] = { ...journey.days[0], completed: true, completedAt: Date.now() - 3 * 86400000 };
  const view = buildReadingPath(journey, []);
  assert.equal(view.restingUntilTomorrow, false);
  assert.equal(view.readTodayKey, null);
  assert.equal(node(view, 'mark:1').readToday, false);
  assert.equal(view.lampKey, 'mark:1.9');
});

test('reading ahead today marks the latest chapter finished', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  const now = Date.now();
  journey.days[0] = { ...journey.days[0], completed: true, completedAt: now - 1 };
  journey.days[1] = { ...journey.days[1], completed: true, completedAt: now };
  const view = buildReadingPath(journey, []);
  assert.equal(view.restingUntilTomorrow, true);
  assert.equal(view.currentKey, 'mark:1.21');
  assert.equal(view.readTodayKey, 'mark:1.9');
  assert.equal(node(view, 'mark:1').readToday, false);
  assert.equal(node(view, 'mark:1.9').readToday, true);
  assert.equal(view.lampKey, 'mark:1.9');
});

test('special stops light up once the road passes them', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  // Pretend the guide covers the whole book and the first five days are read.
  const full = { ...journey, days: Array.from({ length: 16 }, (_, i) => ({ ...journey.days[0], index: i, chapter: i + 1, completed: i < 5, completedAt: i < 5 ? 1 : undefined })) };
  const view = buildReadingPath(full, []);
  assert.equal(view.currentKey, 'mark:6');
  assert.equal(node(view, 'mark:1:quiz').state, 'open');
  assert.equal(node(view, 'mark:4:detour').state, 'open');
  assert.equal(node(view, 'mark:6:quiz').state, 'locked');
  assert.equal(node(view, 'mark:9:detour').state, 'locked');
});

test('a quiz or detour is done once played, but only once the road reaches it', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  const full = { ...journey, days: Array.from({ length: 16 }, (_, i) => ({ ...journey.days[0], index: i, chapter: i + 1, completed: i < 5, completedAt: i < 5 ? 1 : undefined })) };
  const stopsDone = { 'mark:1:quiz': 1, 'mark:9:detour': 1 };
  const view = buildReadingPath(full, [], new Date(), { stopsDone });
  assert.equal(node(view, 'mark:1:quiz').state, 'done');
  assert.equal(node(view, 'mark:4:detour').state, 'open');
  assert.equal(node(view, 'mark:9:detour').state, 'locked');
});

test('quiz and detour stops share one caption shape: label, then the passage', () => {
  const view = buildReadingPath(null, []);
  const quiz = node(view, 'mark:1:quiz');
  assert.equal(quiz.label, 'Quick quiz');
  assert.equal(quiz.detail, 'Mark 1');
  assert.equal(quiz.title, 'Snapshot');
  const detour = node(view, 'mark:4:detour');
  assert.equal(detour.label, 'Detour');
  assert.equal(detour.detail, 'Jonah 1–2');
  assert.equal(detour.title, 'The other sleeper in a storm');
});

test('every section of the road is well formed', () => {
  for (const s of READING_PATH) {
    assert.ok(s.lastChapter >= s.firstChapter, s.key);
    for (const sp of s.specials) {
      assert.ok(sp.afterChapter >= s.firstChapter && sp.afterChapter < s.lastChapter, `${s.key} special after ${sp.afterChapter}`);
    }
  }
  const view = buildReadingPath(null, []);
  const keys = view.sections.flatMap(s => s.nodes.map(n => n.key));
  assert.equal(new Set(keys).size, keys.length, 'stop keys are unique');
});

test('the road is Mark, then Acts, then Philippians: 48 chapters, 9 detours, 8 quizzes', () => {
  assert.deepEqual(READING_PATH.map(s => s.key), ['mark', 'acts', 'philippians']);
  const specials = READING_PATH.flatMap(s => s.specials);
  assert.equal(READING_PATH.reduce((n, s) => n + s.lastChapter - s.firstChapter + 1, 0), 48);
  assert.equal(specials.filter(s => s.kind === 'detour').length, 9);
  assert.equal(specials.filter(s => s.kind === 'quiz').length, 8);
  // Nothing interrupts the climax: no quiz from Mark 14 on.
  assert.ok(!specials.some(s => s.kind === 'quiz' && READING_PATH[0].specials.includes(s) && s.afterChapter >= 14));
});

test('a first quiz played back when it sat after Mark 2 stays done on Day 1', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  const full = { ...journey, days: Array.from({ length: 16 }, (_, i) => ({ ...journey.days[0], index: i, chapter: i + 1, completed: i < 3, completedAt: i < 3 ? 1 : undefined })) };
  const view = buildReadingPath(full, [], new Date(), { stopsDone: { 'mark:2:quiz': 5 } });
  assert.equal(node(view, 'mark:1:quiz').state, 'done');
});

test('the Mark 1 quiz waits for the last of its four short days', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  const keys = buildReadingPath(journey, []).sections[0].nodes.map(n => n.key);
  assert.deepEqual(keys.slice(0, 6), ['mark:1', 'mark:1.9', 'mark:1.21', 'mark:1.35', 'mark:1:quiz', 'mark:2']);
  for (let i = 0; i < 3; i++) journey.days[i] = { ...journey.days[i], completed: true, completedAt: 1 };
  assert.equal(node(buildReadingPath(journey, []), 'mark:1:quiz').state, 'locked');
  journey.days[3] = { ...journey.days[3], completed: true, completedAt: 1 };
  const view = buildReadingPath(journey, []);
  assert.equal(node(view, 'mark:1:quiz').state, 'open');
  assert.equal(view.currentKey, 'mark:2');
  assert.equal(view.sections[0].chaptersDone, 1);
});

test('a plan started on the whole-chapter edition keeps one Mark 1 stop', async () => {
  const { STARTER_JOURNEYS } = await import('../constants/StarterJourneys.ts');
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  const whole = STARTER_JOURNEYS.find(s => s.key === 'book-mark').earlierEditions[0];
  journey.days = whole.map((d, index) => ({ ...d, index, completed: index === 0, completedAt: index === 0 ? 1 : undefined }));
  const view = buildReadingPath(journey, []);
  const keys = view.sections[0].nodes.map(n => n.key);
  assert.deepEqual(keys.slice(0, 3), ['mark:1', 'mark:1:quiz', 'mark:2']);
  assert.equal(view.currentKey, 'mark:2');
  assert.equal(node(view, 'mark:2').dayIndex, 1);
  assert.equal(node(view, 'mark:1').label, 'Mark 1');
});

test('stops are numbered by reading day, not by verse', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  const view = buildReadingPath(journey, []);
  const mark = view.sections[0].nodes.filter(n => n.kind === 'chapter');
  // Mark 1 is four short days, then Mark 2 to 6 two each: Day 1, 2, 3… all the way.
  assert.deepEqual(mark.slice(0, 7).map(n => n.seal), ['1', '2', '3', '4', '5', '6', '7']);
  assert.ok(mark.every(n => n.sealIsDay));
  assert.equal(mark.at(-1).seal, String(journey.days.length));
  // The verse stays in the label (today's card and the stop's card).
  assert.equal(node(view, 'mark:1.9').label, 'Mark 1:9–20');
  // Acts is its own plan, so it starts again at Day 1.
  const acts = view.sections.find(s => s.section.key === 'acts').nodes.find(n => n.kind === 'chapter');
  assert.equal(acts.seal, '1');
});

test('a whole-chapter Mark plan still reads Day 1, Day 2…', async () => {
  const { STARTER_JOURNEYS } = await import('../constants/StarterJourneys.ts');
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  const whole = STARTER_JOURNEYS.find(s => s.key === 'book-mark').earlierEditions[0];
  journey.days = whole.map((d, index) => ({ ...d, index, completed: false }));
  const view = buildReadingPath(journey, []);
  const seals = view.sections[0].nodes.filter(n => n.kind === 'chapter').map(n => n.seal);
  assert.deepEqual(seals, Array.from({ length: 16 }, (_, i) => String(i + 1)));
});
