// Accepted saves must reach disk before their namespace is migrated or cleared.
const pendingWrites = new Set<Promise<void>>();

export function trackLocalDataWrite(write: Promise<void>) {
  pendingWrites.add(write);
  void write.then(
    () => pendingWrites.delete(write),
    () => pendingWrites.delete(write),
  );
}

export async function flushLocalDataWrites(): Promise<void> {
  // A completing write may enqueue another save through a subscriber.
  while (pendingWrites.size) await Promise.all([...pendingWrites]);
}
