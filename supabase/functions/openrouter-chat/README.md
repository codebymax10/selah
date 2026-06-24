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
