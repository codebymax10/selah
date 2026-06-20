// A tiny, React-free pub/sub so any layer (including the AI proxy in lib/) can
// ask the app to show the "create a free account" prompt — without importing
// React or threading a callback through every call site. A single
// <AccountUpsellModal> mounted at the root subscribes and renders the sheet.
//
// This is the UX half of the guest AI limit. The cost half lives server-side in
// the openrouter-chat edge function (the source of truth for the limits); the
// client just reacts to its GUEST_LIMIT response by calling showAccountUpsell().

type Listener = (feature: string | null) => void;

const listeners = new Set<Listener>();

/** Ask the app to surface the account-upsell prompt. `feature` is informational. */
export function showAccountUpsell(feature?: string | null): void {
  for (const listener of listeners) listener(feature ?? null);
}

export function subscribeAccountUpsell(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
