import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, flush } from './helpers/hookHarness.mjs';

import './helpers/aliasHooks.mjs';

globalThis.__DEV__ = false;
const { buildJourneyFromStarter } = await import('../constants/StarterJourneys.ts');
const { activateJourney, withPaused } = await import('../lib/journey/pausedJourneys.ts');
const { mergeJourneyStates, isEmptyJourneyState } = await import('../lib/journeySyncHelpers.ts');
const { buildReadingPath } = await import('../lib/journey/readingPath.ts');

const state = (active, updatedAt, history = [], paused = []) =>
  withPaused({ version: 1, active, history, updatedAt }, paused);
const mark = () => buildJourneyFromStarter('book-mark', 'nlt', null);
const plan = () => buildJourneyFromStarter('who-is-jesus', 'nlt', null);
const read = (journey, days) => ({
  ...journey,
  days: journey.days.map(d => (d.index < days ? { ...d, completed: true, completedAt: 1000 + d.index } : d)),
});

// ── Pure helpers ────────────────────────────────────────────────────────────

test('switching pauses the journey it replaces and keeps its progress', () => {
  const m = read(mark(), 3);
  const p = plan();
  const next = activateJourney(state(m, 10), p);
  assert.equal(next.active.id, p.id);
  assert.deepEqual(next.paused.map(j => j.id), [m.id]);
  assert.equal(next.paused[0].days.filter(d => d.completed).length, 3);
});

test('resuming takes the journey out of paused and pauses the current one', () => {
  const m = read(mark(), 3);
  const p = read(plan(), 2);
  const next = activateJourney(state(p, 10, [], [m]), m);
  assert.equal(next.active.id, m.id);
  assert.deepEqual(next.paused.map(j => j.id), [p.id]);
});

test('a starter keeps one paused copy', () => {
  const older = plan();
  const newer = { ...plan(), id: 'newer-copy' };
  const next = activateJourney(state(newer, 10, [], [older]), mark());
  assert.deepEqual(next.paused.map(j => j.id), ['newer-copy']);
});

test('a state with nothing paused keeps the old shape (no paused key)', () => {
  const s = state(mark(), 10);
  assert.equal('paused' in s, false);
  assert.ok(!isEmptyJourneyState(state(null, 10, [], [mark()])), 'paused journeys make a state non-empty');
});

// ── Sync merge ──────────────────────────────────────────────────────────────

test('merge unions paused journeys and drops any that are active or finished', () => {
  const m = mark(), p = plan(), done = { ...buildJourneyFromStarter('gods-love', 'nlt', null), completedAt: 50 };
  const local = state(p, 20, [], [m]);
  const remote = state(m, 10, [done], [done]);
  const merged = mergeJourneyStates(local, remote);
  assert.equal(merged.active.id, p.id, 'the newer active decision wins');
  assert.deepEqual(merged.paused.map(j => j.id), [m.id]);
  assert.deepEqual(merged.history.map(j => j.id), [done.id]);
});

test('progress a stale device made on a now-paused journey is kept', () => {
  const m = mark(), p = plan();
  const switched = state(p, 20, [], [m]);
  const stale = state(read(m, 2), 10);
  const merged = mergeJourneyStates(switched, stale);
  assert.equal(merged.active.id, p.id);
  assert.equal(merged.paused[0].days.filter(d => d.completed).length, 2);
});

test('resuming on one device folds the paused copy\'s progress into the active one', () => {
  const m = mark();
  const resumed = state(m, 20);
  const pausedThere = state(plan(), 10, [], [read(m, 4)]);
  const merged = mergeJourneyStates(resumed, pausedThere);
  assert.equal(merged.active.id, m.id);
  assert.equal(merged.active.days.filter(d => d.completed).length, 4);
  assert.equal('paused' in merged, false, 'nothing left paused');
});

test('states without paused journeys merge exactly as before', () => {
  const a = state(read(mark(), 1), 10), b = state(read(mark(), 1), 10);
  assert.equal(mergeJourneyStates(a, b), a);
});

// ── The road ────────────────────────────────────────────────────────────────

test('a short plan is drawn as its own road: a stop a day, no quizzes or detours', () => {
  const p = read(plan(), 2);
  const view = buildReadingPath(p, []);
  assert.equal(view.mode, 'plan');
  assert.equal(view.sections.length, 1);
  const nodes = view.sections[0].nodes;
  assert.equal(nodes.filter(n => n.kind === 'chapter').length, p.days.length);
  assert.equal(nodes.filter(n => n.kind === 'quiz' || n.kind === 'detour').length, 0);
  assert.equal(nodes.at(-1).kind, 'milestone');
  assert.equal(view.currentKey, 'plan:3');
  assert.equal(nodes[0].label, 'Day 1');
  assert.equal(nodes[0].theme, p.days[0].theme);
  assert.equal(view.sections[0].section.noun, 'day');
});

test('a custom plan gets its own road too', () => {
  const custom = { ...plan(), starterKey: undefined, id: 'custom-1', title: 'Courage' };
  const view = buildReadingPath(custom, []);
  assert.equal(view.mode, 'plan');
  assert.equal(view.sections[0].section.title, 'Courage');
  assert.equal(view.sections[0].nodes[0].dayIndex, 0);
});

test('the big road shows a paused book where the reader left it', () => {
  // Mark 1 is four short days and Mark 2 two, so six days read = Mark 1 and 2.
  const view = buildReadingPath(null, [], undefined, { paused: [read(mark(), 6)] });
  assert.equal(view.mode, 'road');
  assert.equal(view.currentKey, 'mark:3');
  assert.equal(view.sections[0].chaptersDone, 2);
});

// ── useJourney: switch, resume, finish ─────────────────────────────────────

function fixture() {
  let local;
  const writes = [];
  const h = createHarness({
    '@/lib/AuthContext': { useAuth: () => ({ user: null, isSignedIn: false }) },
    '@/lib/localDataStore': {
      readJourneyData: async () => structuredClone(local), readTranslationData: async () => 'nlt',
      subscribeLocalData: () => () => {},
      writeJourneyData: async next => { local = structuredClone(next); writes.push(local); },
    },
    '@/lib/journeySync': {}, '@/lib/journey/generateJourney': {},
    '@/lib/journey/reviseJourney': {}, '@/lib/useOnboardingProfile': { readOnboardingProfile: async () => null },
  });
  const module = h.load('lib/useJourney.ts');
  const { buildJourneyFromStarter: build } = h.load('constants/StarterJourneys.ts');
  return {
    h, module, writes, build,
    seed: async value => { local = value; await module.primeJourneySnapshot(); },
    last: () => writes.at(-1),
  };
}

test('starting a short plan from Mark pauses Mark; picking Mark again resumes it', async () => {
  const f = fixture();
  const m = read(f.build('book-mark', 'nlt', null), 3);
  await f.seed(state(m, 10));
  const view = f.h.mount(f.module.useJourney); await flush();

  const { journey, resumed } = await view.result.startStarter('who-is-jesus');
  assert.equal(resumed, false);
  assert.equal(f.last().active.id, journey.id);
  assert.deepEqual(f.last().paused.map(j => j.id), [m.id]);

  const back = await view.render().startStarter('book-mark');
  assert.equal(back.resumed, true, 'Mark comes back');
  assert.equal(f.last().active.id, m.id);
  assert.equal(f.last().active.days.filter(d => d.completed).length, 3, 'with its progress');
  assert.deepEqual(f.last().paused.map(j => j.id), [journey.id], 'the plan waits, paused');

  const again = await view.render().startStarter('who-is-jesus');
  assert.equal(again.resumed, true, 'picking the plan again resumes it');
  assert.equal(again.journey.id, journey.id);
  view.unmount();
});

test('finishing a short plan hands Home back to the paused book', async () => {
  const f = fixture();
  const m = read(f.build('book-mark', 'nlt', null), 5);
  const p = read(f.build('who-is-jesus', 'nlt', null), 6);
  await f.seed(state(p, 10, [], [m]));
  const view = f.h.mount(f.module.useJourney); await flush();
  view.result.markDayComplete(6);
  assert.equal(f.last().active.id, m.id);
  assert.equal(f.last().history[0].id, p.id);
  assert.equal('paused' in f.last(), false);
  view.unmount();
});

test('leaving a short plan drops it and resumes the paused book', async () => {
  const f = fixture();
  const m = read(f.build('book-mark', 'nlt', null), 2);
  await f.seed(state(f.build('gods-love', 'nlt', null), 10, [], [m]));
  const view = f.h.mount(f.module.useJourney); await flush();
  view.result.discardActive();
  assert.equal(f.last().active.id, m.id);
  assert.equal('paused' in f.last(), false);
  view.unmount();
});

test('a paused book survives a long run of custom plans', async () => {
  const { trimPaused, MAX_PAUSED } = await import('../lib/journey/pausedJourneys.ts');
  const customs = Array.from({ length: 15 }, (_, i) => ({ id: `c${i}` }));
  const book = { id: 'm', starterKey: 'mark' };
  const out = trimPaused([...customs, book]);
  assert.equal(out.length, MAX_PAUSED);
  assert.ok(out.some(j => j.id === 'm'));
  assert.deepEqual(out.slice(0, 3).map(j => j.id), ['c0', 'c1', 'c2']);
});
