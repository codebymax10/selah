import { useSyncExternalStore } from 'react';

let visible = true;
const listeners = new Set<() => void>();

export function setAndroidTabBarVisible(nextVisible: boolean): void {
  if (visible === nextVisible) return;
  visible = nextVisible;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return visible;
}

export function useAndroidTabBarVisible(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
