import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { SelahWidgets } from '@/modules/liquid-glass';
import { captureLocalDataOwner, scopedStorageKey } from '@/lib/localDataScope';
import { track } from '@/lib/analytics';
import { shouldShowWidgetIntro, widgetIntroCohort, type WidgetIntroState } from './widgetIntroRule';

const KEY = 'selah_widget_intro_v1';

// Widgets need iOS 17 and a binary that carries the widget extension — an
// older binary running newer JS (an OTA) has no SelahWidgets module.
const SUPPORTED =
  Platform.OS === 'ios' && SelahWidgets.available && parseInt(String(Platform.Version), 10) >= 17;

// One "shown" event per app session, not per Home re-render or tab return.
let shownTracked = false;

async function hasWidgetInstalled(): Promise<boolean> {
  return (await SelahWidgets.installedKinds()).length > 0;
}

/**
 * Home's one-time "Selah on your Home Screen" card (see widgetIntroRule for
 * who sees it when). `activeDays`/`today` come from Home's streak details —
 * the same days-of-use record the streak pill counts.
 */
export function useWidgetIntro(activeDays: Set<string>, today: string) {
  const [state, setState] = useState<WidgetIntroState | null>(null);
  // The cohort is decided from the days as first seen, not re-derived later.
  const firstSeen = useRef({ activeDays, today });

  const save = useCallback((next: WidgetIntroState) => {
    setState(next);
    AsyncStorage.setItem(scopedStorageKey(KEY), JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!SUPPORTED) return;
    let cancelled = false;
    const isCurrent = captureLocalDataOwner();
    (async () => {
      let stored: WidgetIntroState | null = null;
      try {
        const raw = await AsyncStorage.getItem(scopedStorageKey(KEY));
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && (parsed.cohort === 'existing' || parsed.cohort === 'new')) {
          stored = { cohort: parsed.cohort, done: parsed.done === true };
        }
      } catch {}
      const fresh = stored === null;
      let next = stored ?? {
        cohort: widgetIntroCohort(firstSeen.current.activeDays, firstSeen.current.today),
        done: false,
      };
      // Someone who already added a widget has found them — nothing to announce.
      if (!next.done && await hasWidgetInstalled()) next = { ...next, done: true };
      if (cancelled || !isCurrent()) return;
      if (fresh || next.done !== stored?.done) save(next);
      else setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [save]);

  const visible = SUPPORTED && shouldShowWidgetIntro(state, activeDays.size);

  // Back from the Home Screen with a widget added (after the guide, or on their
  // own): the card has done its job.
  useEffect(() => {
    if (!visible || !state) return;
    const sub = AppState.addEventListener('change', async appState => {
      if (appState === 'active' && await hasWidgetInstalled()) save({ ...state, done: true });
    });
    return () => sub.remove();
  }, [visible, state, save]);

  useEffect(() => {
    if (!visible || !state || shownTracked) return;
    shownTracked = true;
    track('widget_intro_shown', { cohort: state.cohort });
  }, [visible, state]);

  const opened = useCallback(() => {
    if (state) track('widget_intro_opened', { cohort: state.cohort });
  }, [state]);

  const finish = useCallback((via: 'close' | 'guide') => {
    if (!state || state.done) return;
    track('widget_intro_dismissed', { cohort: state.cohort, via });
    save({ ...state, done: true });
  }, [state, save]);

  return { visible, opened, finish };
}
