# OpenRouter AI gateway

This function accepts only:

```json
{
  "operation": "quick_prayer",
  "payload": {
    "heart": "Help me trust God today."
  }
}
```

`operations.ts` owns the allowlist, schemas, prompts, model parameters, output
limits, guest feature limits, and cost weights. Do not add a generic
`messages`, `prompt`, `model`, or `max_tokens` escape hatch.

## Idempotency

The client sends `X-Selah-Request-Id` (one UUID per question, reused by the
retry it makes when a response is lost in transit). The first attempt claims
that id in `ai_request_results`; a duplicate replays the stored answer, or waits
for the original attempt that is still running. Without it, a retry charges a
second guest lifetime credit and pays for a second generation. The header is
optional — a request without one is answered normally, with no deduplication.

## Cost accounting

`consume_ai_request_budget` charges one request's weight up front, but a request
may call the model up to three times (verification retries, a transient upstream
failure, a `finish_reason: "length"` cut). Every attempt the provider answers
consumes a global credit and, beyond the first, is billed to the per-user daily
counter via `charge_ai_daily_cost` — on success and failure alike. A failed
request gets back only the global credits for attempts that never reached the
provider, so verification failures cannot become free upstream calls. A guest's
lifetime feature credit is still refunded: that one is a product entitlement.

## Deployment

Apply database migrations before deploying the function:

```bash
npx supabase db push --linked
npx supabase functions deploy openrouter-chat
```

Required secret:

```bash
npx supabase secrets set OPENROUTER_API_KEY=...
```

Optional controls:

- `AI_GLOBAL_DAILY_LIMIT` — global upstream call ceiling; default `5000`
- `AI_ANON_MINUTE_REQUEST_LIMIT` — anonymous requests/minute; default `8`
- `AI_ACCOUNT_MINUTE_REQUEST_LIMIT` — permanent-account requests/minute; default `20`
- `AI_ANON_DAILY_COST_LIMIT` — anonymous weighted cost/day; default `50`
- `AI_ACCOUNT_DAILY_COST_LIMIT` — permanent-account weighted cost/day; default `250`
- `AI_ALLOWED_ORIGINS` — comma-separated web origins allowed by CORS

The mobile client treats the guest quota cache as display/latency optimization
only. Database RPCs remain the enforcement source of truth.

## Verification

```bash
npm run verify:ai-security
npx tsc --noEmit
npx expo lint
```
