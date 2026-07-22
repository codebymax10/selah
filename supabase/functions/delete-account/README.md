# Account deletion deployment

Apple-linked accounts use a fresh native Sign in with Apple authorization code.
The Edge Function exchanges that one-time code with Apple, verifies that the
Apple subject matches the caller's Supabase Apple identity, revokes Apple's
refresh/access token, and only then deletes the Selah account.

## Required Supabase Edge Function secrets

- `APPLE_TEAM_ID`: Apple Developer Team ID.
- `APPLE_KEY_ID`: key ID for a Sign in with Apple `.p8` key.
- `APPLE_NATIVE_CLIENT_ID`: the native App ID / iOS bundle identifier
  (`com.selahbible.reader` for the current production app).
- `APPLE_PRIVATE_KEY_BASE64`: base64 of the complete `.p8` file, including its
  PEM header and footer. `APPLE_PRIVATE_KEY` is also supported, but base64 is
  safer for multiline secret transport.

Use a temporary ignored env file so the key does not enter shell history:

```bash
base64 < ~/Downloads/AuthKey_KEYID.p8 | tr -d '\n'

# Put the result and the other values in .env.delete-account.local, then:
npx supabase secrets set --env-file .env.delete-account.local
npx supabase functions deploy delete-account
rm .env.delete-account.local
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are
provided automatically by Supabase.

## PostHog erasure secrets

Account deletion also deletes the caller's PostHog person (and its events),
keyed by the Supabase user id. Set:

- `POSTHOG_PERSONAL_API_KEY`: a personal API key with person write scope
  (PostHog → Settings → Personal API keys). This is NOT the app's public
  ingest token.
- `POSTHOG_PROJECT_ID`: the numeric project id (e.g. `502887`).
- `POSTHOG_HOST` (optional): defaults to `https://us.posthog.com`.

If these are missing the function still deletes the account but logs an error —
the privacy-policy promise of analytics erasure is broken until they are set.

No Apple private key, client secret, Team ID, or Key ID belongs in Expo/EAS
environment variables. The app sends only a one-time Apple authorization code
and nonce over its authenticated Supabase Function request.

## Apple configuration requirements

- The key must have Sign in with Apple enabled for the app's primary App ID.
- The native client ID must exactly match the bundle identifier that produced
  the native authorization code.
- The Services ID used by Supabase's web OAuth/linking flow must be grouped
  under the same primary App ID. This keeps Apple's user subject consistent
  between native sign-in and the guest-upgrade web flow.
- Supabase's Apple provider still needs its separate Services ID client secret
  rotated before its six-month expiry. The deletion function does not reuse
  that stored Supabase provider secret; it creates a short-lived client secret
  server-side for each deletion.

## Failure behavior

- Non-Apple accounts skip Apple and use the existing Supabase deletion path.
- Apple accounts without a fresh authorization code are not modified.
- Expired, reused, mismatched, or invalid Apple authorization is rejected
  before any Selah data is deleted.
- Apple revocation failure blocks deletion.
- If Apple revocation succeeds but later Supabase cleanup fails, the function
  returns `account_deletion_partial_failure`; it never reports success. The
  user can retry, which may require authorizing Apple again.
