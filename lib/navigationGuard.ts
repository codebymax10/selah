// A fast double tap fired two pushes before the new screen covered the button,
// stacking the same screen twice (and taking two Backs to leave). A push asks
// for the slot first; a second one inside the same moment is dropped.
let lastPushAt = 0;

export function claimNavigation(windowMs = 700, now = Date.now()): boolean {
  if (now - lastPushAt < windowMs) return false;
  lastPushAt = now;
  return true;
}
