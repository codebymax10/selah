import assert from 'node:assert/strict';
import test from 'node:test';
import { shouldOfferNotificationPrime } from '../lib/notifications/primePromptEligibility.ts';
import { createHarness, deferred, flush } from './helpers/hookHarness.mjs';

const moments = ['journey_day_completed', 'explanation_closed', 'ask_answer_left', 'highlight_saved', 'note_saved', 'day_one_left'];
const eligible = { preference: 'off', moment: 'highlight_saved', pathname: '/bible', appReady: true, appActive: true, hasSeen: false };

test('all requested actions qualify on their destination screen', () => {
  for (const moment of moments) {
    for (const pathname of ['/', '/bible', '/ask', '/study']) {
      assert.equal(shouldOfferNotificationPrime({ ...eligible, moment, pathname }),
        !['journey_day_completed', 'day_one_left'].includes(moment) || pathname === '/');
    }
  }
});

test('launch, sync, background, auth transitions and an already offered invitation never qualify', () => {
  for (const override of [{ moment: null }, { appActive: false }, { appReady: false }, { hasSeen: true }, { preference: 'daily' }]) {
    assert.equal(shouldOfferNotificationPrime({ ...eligible, ...override }), false);
  }
});

function fixture(t, { pathname: initialPath = '/bible', preference: initialPreference = 'off', seen = false, declined = false, streak: initialStreak = 0, platform = 'ios', permission = true } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let pathname = initialPath;
  let preference = initialPreference;
  let firstReading = null;
  let streak = initialStreak;
  let readPreference = async () => preference;
  let onAppState;
  const tracked = [];
  const jsx = (type, props) => ({ type, props });
  const h = createHarness({
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { Platform: { OS: platform }, AppState: {
      currentState: 'active',
      addEventListener: (_event, listener) => { onAppState = listener; return { remove() {} }; },
    } },
    'expo-router': { usePathname: () => pathname, useSegments: () => ['(tabs)'] },
    '@/lib/firstReading': { useFirstReading: () => ({ firstReading }) },
    '@/lib/useJourney': { useJourney: () => ({ active: { id: 'first-plan' } }) },
    '@/lib/useStreak': { useStreakDetails: () => ({ current: streak }) },
    '@/components/NotificationPrePrime': 'Prime',
    '@/lib/analytics': { track: (event, props) => tracked.push({ event, props }) },
    '@/lib/AuthContext': { useAuth: () => ({ session: {}, loading: false }) },
    '@/lib/GateContext': { useGate: () => ({ onboarded: true, guest: false, loading: false }) },
    '@/lib/localDataStore': { readNotificationPreferenceData: () => readPreference() },
    '@/lib/useNotificationPreference': { useNotificationPreference: () => [preference] },
    '@/lib/notifications/scheduler': { hasNotificationPermission: async () => permission },
    '@/lib/notifications/useNotificationPermission': {
      useNotificationPermission: () => [permission, async () => {}],
      effectiveNotificationPreference: (stored, granted) => (stored === 'daily' && granted === false ? 'off' : stored),
    },
  });
  if (seen) h.disk.set('selah_notif_prime_seen_v1', 'true');
  if (declined) h.disk.set('selah_notif_prime_declined_v1', 'true');
  const module = h.load('lib/notifications/NotificationPrimeProvider.tsx');
  const mount = () => h.mount(() => module.NotificationPrimeProvider({ children: 'Navigator' }));
  const view = mount();
  const trigger = moment => { view.render().props.value(moment); view.render(); };
  const prime = () => view.render().props.children[1].props;
  const settle = async () => { t.mock.timers.tick(700); await flush(); view.render(); };
  t.after(() => view.unmount());
  return { h, module, view, mount, trigger, prime, settle, tracked,
    setFirstReading: next => { firstReading = next; view.render(); },
    route: next => { pathname = next; view.render(); },
    background: () => { onAppState('background'); view.render(); },
    foreground: () => { onAppState('active'); view.render(); },
    setPreference: next => { preference = next; view.render(); },
    deferPreference: request => { readPreference = () => request.promise; },
  };
}

test('the global host opens on Bible, deduplicates simultaneous actions, and stays dismissed across remounts', async t => {
  const f = fixture(t);
  await f.settle();
  assert.equal(f.prime().visible, false);
  f.trigger('highlight_saved');
  f.trigger('note_saved');
  f.trigger('explanation_closed');
  await f.settle();
  assert.equal(f.prime().visible, true);
  assert.deepEqual(f.tracked, []);
  f.prime().onShow();
  await flush();
  assert.equal(f.h.disk.get('selah_notif_prime_seen_v1'), 'true');
  assert.deepEqual(f.tracked, [{ event: 'notification_prime_shown', props: { moment: 'highlight_saved' } }]);
  f.prime().onClose();
  f.trigger('ask_answer_left');
  await f.settle();
  assert.equal(f.prime().visible, false);
  f.view.unmount();
  const second = f.mount();
  second.result.props.value('note_saved'); second.render();
  t.mock.timers.tick(700); await flush();
  assert.equal(second.render().props.children[1].props.visible, false);
  second.unmount();
});

test('journey invitation waits for Home after the ceremony, including tab changes on the way', async t => {
  const f = fixture(t, { pathname: '/journey/1' });
  f.trigger('journey_day_completed');
  await f.settle();
  assert.equal(f.prime().visible, false);
  f.route('/ask'); await f.settle();
  assert.equal(f.prime().visible, false);
  f.route('/'); await f.settle();
  assert.equal(f.prime().visible, true);
});

test('switching tabs carries the invitation to the destination and backgrounding delays it', async t => {
  const f = fixture(t, { pathname: '/ask' });
  f.trigger('ask_answer_left');
  f.route('/study');
  f.background(); await f.settle();
  assert.equal(f.prime().visible, false);
  f.foreground(); await f.settle();
  assert.equal(f.prime().visible, true);
});

for (const options of [{ seen: true }, { preference: 'daily' }]) {
  test(`existing preference suppresses invitation: ${JSON.stringify(options)}`, async t => {
    const f = fixture(t, options);
    f.trigger('explanation_closed'); await f.settle();
    assert.equal(f.prime().visible, false);
  });
}

test('permission preference is re-read before presenting, even if the hook is still hydrating', async t => {
  const f = fixture(t);
  const request = deferred(); f.deferPreference(request);
  f.trigger('note_saved'); t.mock.timers.tick(700);
  request.resolve('daily'); await flush();
  assert.equal(f.prime().visible, false);
});

test('an in-flight eligibility check cannot reveal the invitation after unmount or scope change', async t => {
  const f = fixture(t);
  const request = deferred(); f.deferPreference(request);
  f.trigger('note_saved'); t.mock.timers.tick(700);
  f.view.unmount(); f.h.setScope('other-account');
  request.resolve('off'); await flush();
  assert.equal(f.view.result.props.children[1].props.visible, false);
});

for (const platform of ['ios', 'android']) {
  test(`${platform} note/explanation trigger waits until its sheet has dismissed`, async t => {
    const f = fixture(t, { platform });
    // Supply the rendered provider's value to the hook's context.
    f.view.result.type.value = f.view.result.props.value;
    let visible = true;
    const sheet = f.h.mount(() => f.module.useNotificationPrimeOnDismiss(visible));
    sheet.result.request('note_saved');
    await f.settle();
    assert.equal(f.prime().visible, false);
    visible = false; sheet.render();
    if (platform === 'ios') {
      await f.settle(); assert.equal(f.prime().visible, false);
      sheet.result.onDismiss();
    }
    f.view.render(); await f.settle();
    assert.equal(f.prime().visible, true);
    f.prime().onClose();
    sheet.result.onDismiss(); f.view.render(); await f.settle();
    assert.equal(f.prime().visible, false);
    sheet.unmount();
  });
}

test('saving while reminders are enabled does not leave an invitation waiting for settings to turn off', async t => {
  const f = fixture(t, { preference: 'daily' });
  f.trigger('highlight_saved');
  f.setPreference('off'); await f.settle();
  assert.equal(f.prime().visible, false);
  f.trigger('note_saved'); await f.settle();
  assert.equal(f.prime().visible, true);
});

test('onboarding first reading drops automatic invitations instead of queuing one for Home', async t => {
  const f = fixture(t, { pathname: '/journey/read' });
  f.setFirstReading({ phase: 'reading', journeyId: 'first-plan' });
  f.trigger('highlight_saved');
  f.trigger('explanation_closed');
  await f.settle(); assert.equal(f.prime().visible, false);
  f.route('/');
  await f.settle(); assert.equal(f.prime().visible, false);
  // A later action elsewhere still follows the existing rules.
  f.trigger('note_saved');
  await f.settle(); assert.equal(f.prime().visible, true);
});

test('a pending first-reading handoff suppresses automatic invitations on every route', async t => {
  const f = fixture(t);
  f.setFirstReading({ phase: 'pending' });
  f.trigger('note_saved');
  await f.settle(); assert.equal(f.prime().visible, false);
});

test('the first reading\u2019s own seal is offered on Home even though the trigger fires from the reading', async t => {
  const f = fixture(t, { pathname: '/journey/0' });
  f.setFirstReading({ phase: 'reading', journeyId: 'first-plan' });
  f.trigger('journey_day_completed');
  await f.settle(); assert.equal(f.prime().visible, false);
  f.route('/'); await f.settle();
  assert.equal(f.prime().visible, true);
});

test('reminders on for the account but not permitted on this device still get the invitation', async t => {
  const { trigger, prime, settle } = fixture(t, { preference: 'daily', permission: false });
  trigger('highlight_saved');
  await settle();
  assert.equal(prime().visible, true);
});

test('a Not-now reader is re-asked after their next finished day, no streak needed', async t => {
  const f = fixture(t, { pathname: '/', seen: true, declined: true, streak: 1 });
  f.trigger('journey_day_completed');
  await f.settle();
  assert.equal(f.prime().visible, true);
  assert.equal(f.prime().reask, true);
});

test('a reader who tapped Not now is asked once more after a seal, not after other actions', async t => {
  const g = fixture(t, { pathname: '/', seen: true, declined: true, streak: 3 });
  g.trigger('highlight_saved');
  await g.settle();
  assert.equal(g.prime().visible, false, 'only a seal earns the second ask');
  g.trigger('journey_day_completed');
  await g.settle();
  assert.equal(g.prime().visible, true);
  g.prime().onShow();
  await flush();
  assert.equal(g.h.disk.get('selah_notif_prime_reasked_v1'), 'true');
  assert.deepEqual(g.tracked.at(-1), { event: 'notification_prime_shown', props: { moment: 'journey_day_completed', reask: true } });
});

test('no second ask without a Not now on the sheet', async t => {
  const f = fixture(t, { pathname: '/', seen: true, streak: 5 });
  f.trigger('journey_day_completed');
  await f.settle();
  assert.equal(f.prime().visible, false);
});

test('never a third ask', async t => {
  const g = fixture(t, { pathname: '/', seen: true, declined: true, streak: 5 });
  g.h.disk.set('selah_notif_prime_reasked_v1', 'true');
  g.trigger('journey_day_completed');
  await g.settle();
  assert.equal(g.prime().visible, false);
});

test('leaving the first reading unfinished asks to save the place, back on Home', async t => {
  const f = fixture(t, { pathname: '/journey/0' });
  f.setFirstReading({ phase: 'reading', journeyId: 'first-plan' });
  f.trigger('day_one_left');
  await f.settle(); assert.equal(f.prime().visible, false);
  f.route('/'); await f.settle();
  assert.equal(f.prime().visible, true);
  assert.equal(f.prime().moment, 'day_one_left');
  assert.equal(f.prime().journeyId, 'first-plan');
});

test('Save your place can be the second ask, with no streak needed', async t => {
  const f = fixture(t, { pathname: '/', seen: true, declined: true, streak: 0 });
  f.trigger('day_one_left');
  await f.settle();
  assert.equal(f.prime().visible, true);
  assert.equal(f.prime().reask, true);
});

test('Save your place is never a third ask', async t => {
  const g = fixture(t, { pathname: '/', seen: true, declined: true, streak: 0 });
  g.h.disk.set('selah_notif_prime_reasked_v1', 'true');
  g.trigger('day_one_left');
  await g.settle();
  assert.equal(g.prime().visible, false);
});

test('Save your place is no second ask without a Not now', async t => {
  const h = fixture(t, { pathname: '/', seen: true, streak: 0 });
  h.trigger('day_one_left');
  await h.settle();
  assert.equal(h.prime().visible, false);
});
