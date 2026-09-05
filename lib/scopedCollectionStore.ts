import { captureLocalDataOwner, getActiveLocalDataScope } from '@/lib/localDataScope';
import { trackLocalDataWrite } from '@/lib/localDataWrites';

// Shared synchronous mutations keep independently mounted consumers from
// replacing each other's additions. Disk writes are ordered; stale disk reads
// cannot roll back a newer mutation or repopulate a different account's cache.
export function createScopedCollectionStore<T>(
  empty: T,
  read: () => Promise<T>,
  write: (value: T) => Promise<void>,
) {
  let scope = getActiveLocalDataScope();
  let snapshot = empty;
  let revision = 0;
  let pending = 0;
  let queue = Promise.resolve();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(listener => listener());
  const getSnapshot = () => {
    const currentScope = getActiveLocalDataScope();
    if (scope !== currentScope) {
      scope = currentScope;
      snapshot = empty;
      revision += 1;
    }
    return snapshot;
  };
  const refresh = async () => {
    getSnapshot();
    const isCurrent = captureLocalDataOwner();
    const startedAt = revision;
    if (pending) await queue;
    if (!isCurrent() || startedAt !== revision) return;
    const next = await read();
    if (!isCurrent() || startedAt !== revision || pending) return;
    snapshot = next;
    revision += 1;
    emit();
  };
  const mutate = (update: (current: T) => T) => {
    snapshot = update(getSnapshot());
    revision += 1;
    const next = snapshot;
    const isCurrent = captureLocalDataOwner();
    pending += 1;
    queue = queue.then(async () => {
      if (isCurrent()) await write(next);
    }).catch(error => {
      console.warn('[local-data] persistence failed', error);
    }).finally(() => { pending -= 1; });
    trackLocalDataWrite(queue);
    emit();
    return next;
  };
  return {
    getSnapshot, refresh, mutate,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
