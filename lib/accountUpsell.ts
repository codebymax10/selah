// A tiny, React-free pub/sub so any layer (including the AI proxy in lib/) can
// ask the app to show the "create a free account" prompt — without importing
// React or threading a callback through every call site. A single
// <AccountUpsellModal> mounted at the root subscribes and renders the sheet.
//
// This is the UX half of the guest AI limit. The cost half lives server-side in
// the openrouter-chat edge function (the source of truth for the limits); the
// client just reacts to its GUEST_LIMIT response by calling showAccountUpsell().
//
// Only the MOST RECENTLY subscribed listener is notified. On iOS a root-level
// RN Modal cannot present while another Modal (the Explanation sheet, the
// Reflect sheet) is already up — the attempt fails silently and the native view
// wedges in a "presented" state it never recovers from. So any screen that
// hosts AI inside its own Modal mounts a second <AccountUpsellModal> INSIDE
// that Modal; being mounted later it takes the top of this stack and presents
// from the sheet's own view controller, and the root instance stays dormant
// until the sheet closes and unsubscribes it.

type Listener = (feature: string | null) => void;

const listeners: Listener[] = [];

/** Ask the app to surface the account-upsell prompt. `feature` is informational. */
export function showAccountUpsell(feature?: string | null): void {
  listeners[listeners.length - 1]?.(feature ?? null);
}

export function subscribeAccountUpsell(listener: Listener): () => void {
  listeners.push(listener);
  return () => {
    const index = listeners.lastIndexOf(listener);
    if (index !== -1) listeners.splice(index, 1);
  };
}
