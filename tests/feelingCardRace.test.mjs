import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, deferred, flush } from './helpers/hookHarness.mjs';

function nodes(node) {
  if (!node || typeof node !== 'object') return [];
  const children = [node.props?.children].flat(Infinity).filter(Boolean);
  return [node, ...children.flatMap(nodes)];
}
function label(node) {
  if (!node || typeof node !== 'object') return '';
  const children = node?.props?.children;
  if (typeof children === 'string') return children;
  return [children].flat(Infinity).map(child => typeof child === 'string' ? child : label(child)).join('');
}
function press(view, text) {
  const button = nodes(view.render()).find(node => node.props?.onPress && label(node) === text);
  assert.ok(button, `visible button: ${text}`);
  return button.props.onPress();
}

test('FeelingCard Show another and translation changes never display the previous passage prayer', async () => {
  const requests = [];
  let translation = 'kjv';
  const jsx = (type, props) => ({ type, props });
  const h = createHarness({
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { Pressable: 'Pressable', View: 'View', Text: 'Text', StyleSheet: { create: x => x, hairlineWidth: 1 } },
    'react-native-reanimated': { __esModule: true, default: { View: 'Animated.View' }, FadeIn: { duration: () => null } },
    'expo-haptics': { selectionAsync() {}, impactAsync() {}, notificationAsync() {}, ImpactFeedbackStyle: { Light: 1 }, NotificationFeedbackType: { Success: 1 } },
    '@/components/SelahSpinner': 'Spinner',
    '@/components/WrapText': 'WrapText',
    '@/lib/bibleApi': { prefetchChapters() {} },
    '@/lib/useTranslation': { useTranslation: () => [translation] },
    '@/lib/usePassageText': { usePassageText: (_p, fallback) => fallback },
    '@/lib/quickPrayer': { generateQuickPrayer: (...args) => {
      const request = deferred(); requests.push({ ...request, args }); return request.promise;
    } },
  });
  const FeelingCard = h.load('components/FeelingCard.tsx').default;
  const view = h.mount(() => FeelingCard({ colors: {}, onReadInFull() {} }));
  press(view, 'Anxious');
  const old = press(view, 'Pray with this');
  press(view, 'Show another');
  const next = press(view, 'Pray with this');
  assert.notDeepEqual(requests[0].args[2], requests[1].args[2]);
  requests[0].resolve('OLD PRAYER'); await old;
  assert.equal(nodes(view.render()).some(node => node.props?.text === 'OLD PRAYER'), false);
  assert.ok(nodes(view.result).some(node => node.type === 'Spinner'));
  requests[1].resolve('CURRENT PRAYER'); await next;
  assert.ok(nodes(view.render()).some(node => node.props?.text === 'CURRENT PRAYER'));
  translation = 'web';
  assert.equal(nodes(view.render()).some(node => node.props?.text === 'CURRENT PRAYER'), false);
  const translated = press(view, 'Pray with this');
  assert.equal(requests[2].args[3], 'web');
  requests[2].resolve('WEB PRAYER'); await translated;
  assert.ok(nodes(view.render()).some(node => node.props?.text === 'WEB PRAYER'));
  await flush(); view.unmount();
});
