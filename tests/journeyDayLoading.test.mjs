import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, deferred, flush } from './helpers/hookHarness.mjs';

function nodes(node) {
  if (!node || typeof node !== 'object') return [];
  return [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
}
function fixture({ authored = false } = {}) {
  let routeDay = '0', translation = 'nlt';
  let active = { id: 'custom-1', title: 'Test journey', days: [0, 1].map(index => ({
    index, theme: `Day ${index + 1}`, bookId: 'john', bookName: 'John', chapter: index + 1,
    verseStart: 1, verseEnd: 3, completed: false, ...(authored ? { explanation: 'Bundled devotional' } : {}),
  })) };
  const cache = new Map(), downloads = [], explanations = [];
  const key = (book, chapter, start, end, tr) => [book, chapter, start, end, tr].join('|');
  const save = (target, text) => {
    if (active?.id !== target.journeyId) return false;
    active = { ...active, days: active.days.map(d => d.index === target.dayIndex ? { ...d, explanation: text } : d) };
    return true;
  };
  const noop = () => {};
  const jsx = (type, props) => ({ type, props });
  const router = { push: noop, back: noop, dismissTo: noop };
  const h = createHarness({
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { Alert: { alert: noop }, BackHandler: { addEventListener: () => ({ remove: noop }) },
      Platform: { OS: 'ios' }, Pressable: 'Pressable', ScrollView: 'ScrollView',
      Text: 'Text', View: 'View', useColorScheme: () => 'light', StyleSheet: { create: x => x, hairlineWidth: 1 } },
    'react-native-reanimated': { __esModule: true, default: { View: 'Animated.View' },
      useSharedValue: value => ({ value }), useAnimatedStyle: fn => fn(),
      withDelay: (_delay, value) => value, withRepeat: value => value, withSpring: value => value, withTiming: value => value,
      Easing: { out: x => x, inOut: x => x, cubic: noop, quad: noop } },
    'expo-router': { useLocalSearchParams: () => ({ day: routeDay }), useRouter: () => router, useFocusEffect: noop },
    'expo-haptics': { selectionAsync: noop, impactAsync: noop, notificationAsync: noop,
      ImpactFeedbackStyle: { Rigid: 1 }, NotificationFeedbackType: { Success: 1 } },
    'expo-linear-gradient': { LinearGradient: 'Gradient' }, 'expo-status-bar': { StatusBar: 'StatusBar' },
    '@expo/vector-icons': { Feather: 'Feather', Ionicons: 'Ionicons' },
    '@/lib/useSafeInsets': { useSafeInsets: () => ({ top: 0, bottom: 0 }) },
    '@/lib/notifications/NotificationPrimeProvider': { useNotificationPrime: () => noop },
    '@/lib/analytics': { track: noop, setPersonProperties: noop }, '@/lib/reviewPrompt': { maybeAskForReview: noop, queueReviewAsk: noop },
    '@/lib/useStreak': { useStreakDetails: () => ({ current: 0, readDays: new Set(), today: '2026-11-20' }) },
    '@/lib/firstReading': { useFirstReading: () => ({ firstReading: null }), writeFirstReading: async () => {} },
    '@/lib/useJourneyPosition': { useJourneyPosition: () => ({}) },
    '@/components/SelahSpinner': 'Spinner', '@/components/WrapText': 'WrapText',
    '@/components/journey/BookDayReading': 'BookDayReading',
    '@/constants/StarterJourneys': { isBookJourney: () => false, bookFinishedLine: () => null },
    '@/modules/liquid-glass': { NativeTabBar: { setVisible: noop } },
    '@/lib/useJourney': { useJourney: () => ({ active, history: [], loading: false,
      markDayComplete: noop, setDayExplanation: save, markDayPassageRead: noop }) },
    '@/lib/useTranslation': { useTranslation: () => [translation] },
    '@/lib/useLastRead': { useLastRead: () => [{}, noop] },
    '@/lib/openRouterProxy': { GuestLimitError: class extends Error {} },
    '@/lib/bibleApi': {
      PassageUnavailableError: class extends Error {},
      ChapterUnavailableError: class extends Error {},
      prefetchChapters: noop,
      getCachedPassageVerses: (...args) => cache.get(key(...args)) ?? null,
      fetchPassageVerses: (...args) => {
        const req = deferred(); downloads.push({ ...req, args });
        return req.promise.then(verses => { cache.set(key(...args), verses); return verses; });
      },
    },
    '@/lib/bibleExplain': { explainBiblePassage: args => { const req = deferred(); explanations.push({ ...req, args }); return req.promise; } },
  });
  const screen = h.load('app/journey/[day].tsx').default;
  const view = h.mount(screen);
  const block = () => nodes(view.render()).find(node => node.type?.name === 'ExplanationBlock');
  const settle = async () => { for (let i = 0; i < 4; i++) { await flush(); view.render(); } };
  return { view, downloads, explanations, block, settle, replace: next => { active = next; }, current: () => active,
    day: n => { routeDay = String(n); }, translation: tr => { translation = tr; },
  };
}
const verses = text => [1, 2, 3].map(verse => ({ verse, text }));

test('custom day shows Scripture loading, exposes a failure, and retries through a saved devotional', async () => {
  const f = fixture();
  assert.equal(f.block().props.loading, true);
  assert.equal(f.explanations.length, 0);
  f.downloads[0].reject(new Error('offline')); await f.settle();
  assert.match(f.block().props.error, /Check your connection/);
  assert.equal(f.block().props.loading, false);
  // Exercise the actual rendered Try again button, not a private callback.
  const errorBlock = f.block();
  const button = nodes(errorBlock.type(errorBlock.props)).find(node => node.type === 'Pressable');
  assert.ok(button); button.props.onPress(); await f.settle();
  assert.equal(f.downloads.length, 2);
  assert.equal(f.block().props.loading, true);
  assert.equal(f.block().props.error, null);
  f.downloads[1].resolve(verses('Current Scripture')); await f.settle();
  assert.equal(f.explanations.length, 1);
  assert.match(f.explanations[0].args.passageText, /Current Scripture/);
  f.explanations[0].resolve('Finished devotional'); await f.settle();
  assert.equal(f.block().props.done, true);
  f.block().props.onDone(); await f.settle();
  assert.equal(f.block().props.text, 'Finished devotional');
  assert.equal(f.block().props.loading, false);
  assert.equal(f.explanations.length, 1);
  f.view.unmount();
});

test('AI failure retries generation without downloading Scripture again', async () => {
  const f = fixture();
  f.downloads[0].resolve(verses('Current')); await f.settle();
  f.explanations[0].reject(new Error('Please try the devotional again.')); await f.settle();
  assert.match(f.block().props.error, /devotional again/);
  f.block().props.onRetry(); await f.settle();
  assert.equal(f.downloads.length, 1);
  assert.equal(f.explanations.length, 2);
  f.explanations[1].resolve('Retry succeeded'); await f.settle();
  f.block().props.onDone(); await f.settle();
  assert.equal(f.block().props.text, 'Retry succeeded');
  f.view.unmount();
});

test('a previous day\'s failed download cannot replace the new day\'s loading or Scripture', async () => {
  const f = fixture(); f.day(1); await f.settle();
  assert.equal(f.downloads.length, 2);
  f.downloads[0].reject(new Error('Old failure')); await f.settle();
  assert.equal(f.block().props.error, null);
  assert.equal(f.block().props.loading, true);
  f.downloads[1].resolve(verses('Day two Scripture')); await f.settle();
  assert.equal(f.explanations.length, 1);
  assert.equal(f.explanations[0].args.journey.dayNumber, 2);
  assert.match(f.explanations[0].args.passageText, /Day two Scripture/);
  f.view.unmount();
});

test('changing translation clears passage errors and only generates from the new wording', async () => {
  const f = fixture(); f.downloads[0].reject(new Error('offline')); await f.settle();
  f.translation('web'); await f.settle();
  assert.equal(f.block().props.error, null);
  assert.equal(f.block().props.loading, true);
  f.downloads[1].resolve(verses('WEB Scripture')); await f.settle();
  assert.equal(f.explanations[0].args.translation, 'web');
  assert.match(f.explanations[0].args.passageText, /WEB Scripture/);
  f.view.unmount();
});

test('bundled devotionals remain visible when Scripture is offline', async () => {
  const f = fixture({ authored: true });
  f.downloads[0].reject(new Error('offline')); await f.settle();
  const block = f.block();
  assert.equal(block.props.text, 'Bundled devotional');
  assert.equal(block.props.loading, false);
  assert.equal(f.explanations.length, 0);
  const rendered = nodes(block.type(block.props));
  assert.ok(rendered.some(node => node.props?.text === 'Bundled devotional'));
  assert.equal(rendered.some(node => node.type === 'Pressable'), false);
  f.view.unmount();
});

test('a pending devotional cannot overwrite a replacement journey', async () => {
  const f = fixture();
  f.downloads[0].resolve(verses('Original Scripture')); await f.settle();
  f.replace({ id: 'replacement', title: 'Replacement', days: [{ index: 0, theme: 'New day',
    bookId: 'mark', bookName: 'Mark', chapter: 4, verseStart: 1, verseEnd: 3,
    explanation: 'Replacement devotional', completed: false }] });
  await f.settle();
  f.explanations[0].resolve('Old journey devotional'); await f.settle();
  assert.equal(f.current().days[0].explanation, 'Replacement devotional');
  f.view.unmount();
});

test('an unrevealed devotional retains its original journey identity on a plan switch', async () => {
  const f = fixture();
  f.downloads[0].resolve(verses('Original Scripture')); await f.settle();
  f.explanations[0].resolve('Old journey devotional'); await f.settle();
  assert.equal(f.block().props.done, true);
  // Same passage in another plan must still invalidate the pending reveal.
  f.replace({ ...f.current(), id: 'replacement', days: f.current().days.map(d => ({ ...d, explanation: 'New devotional' })) });
  await f.settle();
  f.block().props.onDone(); await f.settle();
  assert.equal(f.current().days[0].explanation, 'New devotional');
  f.view.unmount();
});
