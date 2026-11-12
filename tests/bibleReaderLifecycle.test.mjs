import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { createHarness } from './helpers/hookHarness.mjs';

// Execute the screen's actual lifecycle callbacks against platform/store mocks.
// Parsing extracts code without copying its implementation into the test.
function find(node, predicate) {
  if (predicate(node)) return node;
  let result;
  ts.forEachChild(node, child => { result ??= find(child, predicate); });
  return result;
}
function callback(file, variable) {
  const source = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const expression = variable
    ? find(tree, n => ts.isVariableDeclaration(n) && n.name.getText(tree) === variable).initializer
    : find(tree, n => ts.isCallExpression(n) && n.expression.getText(tree) === 'useFocusEffect');
  return variable ? expression.arguments[0].getText(tree) : expression.arguments[0].arguments[0].getText(tree);
}
function compile(code, scope) {
  const js = ts.transpileModule(`(() => { const cb = ${code}; return cb; })()`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return vm.runInNewContext(js, scope);
}
function fixture(platform, passage = { bookId: 'john', chapter: 1, verseStart: 1 }) {
  const h = createHarness(), handoff = h.load('lib/journeyReading.ts');
  const visibility = h.load('lib/androidTabBarVisibility.ts');
  const view = h.mount(visibility.useAndroidTabBarVisible);
  const session = { journeyId: 'journey-1', dayIndex: 0, passage };
  handoff.setJourneyReading(session);
  let range, nativeVisible = true;
  const noop = () => {};
  const scope = {
    Platform: { OS: platform }, NativeTabBar: { setVisible: visible => { nativeVisible = visible; } },
    setAndroidTabBarVisible: visibility.setAndroidTabBarVisible, initialJourneyReading: session,
    journeyReadingRef: { current: null }, chapterRef: { current: { bookId: passage.bookId, chapter: passage.chapter } },
    tabBarShown: { current: true }, isFocusedRef: { current: false }, popupOpenRef: { current: false },
    headerCollapsedRef: { current: false }, headerCollapsed: { value: 0 },
    consumeJourneyReading: handoff.consumeJourneyReading, journeyReadingRange: handoff.journeyReadingRange,
    setJourneyReadingSession: noop, setFocusRange: next => { range = next; },
    consumeVerseTarget: () => null, refreshLibrary: noop, withTiming: v => v,
    BackHandler: { addEventListener: () => ({ remove: noop }) }, hardwareBackRef: { current: () => false },
    // The road (Home) re-centres on today a beat after focus.
    asHome: true, centreRef: { current: noop }, setTimeout: () => 0, clearTimeout: noop,
  };
  scope.setTabBarVisible = compile(callback('app/(tabs)/bible.tsx', 'setTabBarVisible'), scope);
  return { view, scope, range: () => range, native: () => nativeVisible,
    focus: compile(callback('app/(tabs)/bible.tsx'), scope),
    home: compile(callback('components/journey/ReadingPath.tsx'), scope), h };
}

test('Android retains a usable tab bar when returning Home from a journey reader', () => {
  const f = fixture('android');
  const leave = f.focus();
  leave(); f.home();
  assert.equal(f.view.render(), true);
  f.view.unmount();
});

test('iOS keeps native tabs hidden over the day and restores them on Home focus', () => {
  const f = fixture('ios');
  const leave = f.focus();
  assert.equal(f.native(), false);
  leave();
  assert.equal(f.native(), false);
  f.home();
  assert.equal(f.native(), true);
  f.view.unmount();
});

for (const [start, end] of [[1, undefined], [3, undefined], [2, 4]]) {
  test(`journey focus renders the intended passage ${start} to ${end ?? 'chapter end'}`, () => {
    const f = fixture('ios', { bookId: 'john', chapter: 1, verseStart: start, verseEnd: end });
    const leave = f.focus();
    const { buildReaderBlocks, sliceReaderBlocks } = f.h.load('lib/readerParagraphs.ts');
    const verses = [1, 2, 3, 4, 5].map(verse => ({ verse, text: `Verse ${verse}.` }));
    const visible = sliceReaderBlocks(buildReaderBlocks(verses), f.range()).flatMap(b => b.runs?.map(r => r.verse) ?? []);
    assert.deepEqual(visible, verses.filter(v => v.verse >= start && (end == null || v.verse <= end)).map(v => v.verse));
    leave(); f.view.unmount();
  });
}
