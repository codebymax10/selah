// How a single request's upstream attempts are billed.
//
// One request may call the model more than once: a guarded operation retries
// until its answer passes verification, and an unguarded one retries a
// transient upstream failure or a generation cut off at max_tokens. Every
// attempt that reached a 200 from the provider generated tokens and cost real
// money, whether or not the app could use the answer.
//
// The budget RPC charges ONE request's cost up front, so without this the daily
// and global ceilings bounded a third of the actual spend — and a client (or a
// flaky provider) that reliably fails verification could burn three generations
// per allowed request while the guest's lifetime credit was refunded each time.

export type AttemptLedger = {
  // Global daily credits consumed for this request (one per upstream attempt).
  globalCredits: number;
  // Attempts the provider answered — the ones that actually cost money.
  billedAttempts: number;
};

export function newAttemptLedger(): AttemptLedger {
  return { globalCredits: 0, billedAttempts: 0 };
}

// The up-front charge covers the request's planned generations — one, or two
// for Ask in one trip (search + answer); each additional one is charged after
// the fact at the same per-generation weight.
export function extraDailyCostUnits(
  ledger: AttemptLedger,
  costUnits: number,
  coveredAttempts = 1,
): number {
  return Math.max(0, ledger.billedAttempts - coveredAttempts) * costUnits;
}

// A request that produced no answer gives back only the credits it never spent
// (attempts that never reached the provider — an outage or a connection
// failure). Generations the provider actually performed stay counted, so a
// failing request can never be an unbounded source of free upstream calls.
export function refundableGlobalCredits(ledger: AttemptLedger): number {
  return Math.max(0, ledger.globalCredits - ledger.billedAttempts);
}
