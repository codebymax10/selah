import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { AppState, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';
import { scopedStorageKey } from '@/lib/localDataScope';
import { trackLocalDataWrite } from '@/lib/localDataWrites';

const KEY = 'selah_journey_positions_v1';
// One queue per namespace prevents two screens' positions overwriting each
// other. Bound the map so finished/abandoned plans don't grow storage forever.
const queues = new Map<string, Promise<void>>();
export function saveJourneyPosition(storageKey: string, passageKey: string, y: number) {
  const next = (queues.get(storageKey) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const raw = await AsyncStorage.getItem(storageKey);
    let positions: Record<string, number> = {};
    try {
      const value = raw ? JSON.parse(raw) : {};
      if (value && typeof value === 'object' && !Array.isArray(value)) positions = value;
    } catch { /* discard invalid positions */ }
    delete positions[passageKey];
    positions[passageKey] = Number.isFinite(y) ? Math.max(0, y) : 0;
    await AsyncStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(Object.entries(positions).slice(-80))));
  });
  queues.set(storageKey, next);
  trackLocalDataWrite(next);
  void next.finally(() => { if (queues.get(storageKey) === next) queues.delete(storageKey); }).catch(() => {});
  return next;
}

export function useJourneyPosition(key: string | null, scroll: RefObject<ScrollView | null>) {
  const state = useRef({ key: '', storageKey: '', y: 0, loaded: false, restored: false, dirty: false, height: 0 });
  const restore = useCallback(() => {
    const current = state.current;
    if (!current.loaded || current.restored || !current.height || !scroll.current) return;
    scroll.current.scrollTo({ y: current.y, animated: false });
    current.restored = true;
  }, [scroll]);
  useEffect(() => {
    if (!key) { state.current.loaded = false; state.current.restored = false; return; }
    let cancelled = false;
    const storageKey = scopedStorageKey(KEY);
    const current = { key, storageKey, y: 0, loaded: false, restored: false, dirty: false, height: state.current.height };
    state.current = current;
    const flush = () => {
      if (!current.dirty) return;
      current.dirty = false;
      void saveJourneyPosition(storageKey, key, current.y).catch(() => {});
    };
    void AsyncStorage.getItem(storageKey).then(raw => {
      if (cancelled) return;
      try { const y = raw ? JSON.parse(raw)[key] : 0; current.y = Number.isFinite(y) && y > 0 ? y : 0; } catch { /* start at top */ }
      current.loaded = true;
      restore();
    }).catch(() => { if (!cancelled) { current.loaded = true; restore(); } });
    const timer = setInterval(flush, 300);
    const subscription = AppState.addEventListener('change', status => { if (status !== 'active') flush(); });
    return () => { cancelled = true; clearInterval(timer); subscription.remove(); flush(); };
  }, [key, restore]);
  return {
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!state.current.restored) return;
      state.current.y = event.nativeEvent.contentOffset.y;
      state.current.dirty = true;
    },
    onContentSizeChange: (_width: number, height: number) => { state.current.height = height; restore(); },
  };
}
