import { useSyncExternalStore } from 'react';
import type { WidgetTarget } from '@/lib/widgets/widgetLinks';

// The widget tap waiting to be acted on. Written by app/+native-intent.tsx (which
// runs outside React, possibly before the tree exists) and consumed by WidgetGate
// once the route gate has settled.
let pending: { target: WidgetTarget; at: number } | null = null;
const listeners = new Set<() => void>();

export function setPendingWidgetTarget(target: WidgetTarget) {
  pending = { target, at: Date.now() };
  listeners.forEach(l => l());
}

export function clearPendingWidgetTarget() {
  pending = null;
  listeners.forEach(l => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePendingWidgetTarget() {
  return useSyncExternalStore(subscribe, () => pending, () => pending);
}
