// Set by NotificationPrimeProvider while a notification invitation is queued
// or on screen (incl. the "Not now" re-ask, which hasSeenPrimePrompt can't
// see). The queued store-review ask reads it so the two never stack on one
// celebration. Dependency-free so either side can import it.
let busy = false;

export function setNotificationPrimeBusy(next: boolean) {
  busy = next;
}

export function isNotificationPrimeBusy() {
  return busy;
}
