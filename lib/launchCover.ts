// Release signal for the cold-launch cover (components/LaunchCover.tsx).
//
// The cover sits at the very root of the tree, above every provider and gate,
// so the route gate (which lives deep inside them) can't hand it a prop. This
// one-way latch is the hand-off: whoever decides the first real screen has
// painted calls releaseLaunchCover(); the cover fades itself out.

let released = false;
const listeners = new Set<() => void>();

export function releaseLaunchCover(): void {
  if (released) return;
  released = true;
  listeners.forEach(l => l());
}

export function isLaunchCoverReleased(): boolean {
  return released;
}

export function subscribeLaunchCover(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
