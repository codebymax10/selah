// Supabase Edge Function: delete-account
//
// Apple-linked accounts must send a fresh native Apple authorization code.
// The function exchanges it using server-only Apple credentials, verifies that
// it belongs to the caller's Apple identity, revokes it, and only then deletes
// the user's Selah data and Supabase auth account.
//
// Deploy: npx supabase functions deploy delete-account
// Secrets: see README.md in this directory.

// Deno Edge Functions support URL imports; the app's ESLint resolver does not.
// eslint-disable-next-line import/no-unresolved
import { createClient, type User } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  AppleRevocationError,
  revokeAppleAuthorization,
  type AppleServerConfig,
} from './apple.ts';

interface DeleteAccountBody {
  appleAuthorizationCode?: unknown;
  appleNonce?: unknown;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'method_not_allowed' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return json(
      { error: 'Your session has expired. Please sign in again.', code: 'invalid_session' },
      401,
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('[delete-account] missing Supabase credentials');
    return json(
      { error: 'Account deletion is temporarily unavailable.', code: 'server_configuration' },
      503,
    );
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) {
    return json(
      { error: 'Your session has expired. Please sign in again.', code: 'invalid_session' },
      401,
    );
  }

  const appleIdentities = getAppleIdentities(user);
  const hasAppleIdentity = appleIdentities.length > 0 || metadataIncludesApple(user);
  let appleAuthorizationRevoked = false;

  if (hasAppleIdentity) {
    const expectedSubjects = appleIdentities.flatMap(identity => {
      const data = identity.identity_data ?? {};
      return [identity.id, data.sub, data.provider_id]
        .filter((value): value is string => typeof value === 'string' && value.length > 0);
    });

    if (expectedSubjects.length === 0) {
      console.error('[delete-account] Apple identity has no provider subject');
      return json(
        {
          error: 'This Apple account could not be verified. Please contact support.',
          code: 'apple_identity_unavailable',
        },
        409,
      );
    }

    const body = await readBody(req);
    if (!body.ok) return body.response;

    const authorizationCode = body.value.appleAuthorizationCode;
    const rawNonce = body.value.appleNonce;
    if (
      typeof authorizationCode !== 'string' ||
      authorizationCode.length === 0 ||
      authorizationCode.length > 4096 ||
      typeof rawNonce !== 'string' ||
      rawNonce.length < 16 ||
      rawNonce.length > 256
    ) {
      return json(
        {
          error: 'Confirm with Apple before deleting this account.',
          code: 'apple_reauthentication_required',
        },
        409,
      );
    }

    let appleConfig: AppleServerConfig;
    try {
      appleConfig = readAppleConfig();
    } catch (error) {
      console.error('[delete-account] Apple configuration error', error);
      return json(
        {
          error: 'Apple account deletion is temporarily unavailable.',
          code: 'apple_configuration_error',
        },
        503,
      );
    }

    try {
      await revokeAppleAuthorization({
        authorizationCode,
        rawNonce,
        expectedSubjects: [...new Set(expectedSubjects)],
        config: appleConfig,
      });
      appleAuthorizationRevoked = true;
    } catch (error) {
      if (error instanceof AppleRevocationError) {
        console.error(`[delete-account] Apple revocation failed: ${error.failure}`);
        return appleFailureResponse(error);
      }
      console.error('[delete-account] unexpected Apple revocation failure', error);
      return json(
        {
          error: 'Apple could not revoke this authorization. Please try again.',
          code: 'apple_revocation_failed',
        },
        502,
      );
    }
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  // The privacy policy promises analytics erasure: PostHog holds a person
  // record (and its events) keyed by the Supabase user id for everyone,
  // including guests. Delete it BEFORE the auth user so a PostHog failure
  // leaves the account intact and the whole deletion can simply be retried.
  const posthogOutcome = await deletePostHogPerson(user.id);
  if (posthogOutcome === 'failed') {
    return partialFailure(appleAuthorizationRevoked);
  }

  // support_messages uses ON DELETE SET NULL, so remove these rows before the
  // auth user. Other user-owned tables are removed by their ON DELETE CASCADE
  // constraints when deleteUser succeeds.
  const { error: supportError } = await adminClient
    .from('support_messages')
    .delete()
    .eq('user_id', user.id);
  if (supportError) {
    console.error('[delete-account] support_messages cleanup failed', supportError);
    return partialFailure(appleAuthorizationRevoked);
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error('[delete-account] deleteUser failed', deleteError);
    return partialFailure(appleAuthorizationRevoked);
  }

  return json({ success: true, appleAuthorizationRevoked }, 200);
});

// Deletes the PostHog person identified by the Supabase user id, including its
// events (delete_events schedules an async event wipe). 'deleted' also covers
// "no person found" — nothing to erase. 'skipped' means the secrets are not
// configured; deletion proceeds, but the gap is logged loudly because it breaks
// the privacy-policy promise until the secrets are set.
async function deletePostHogPerson(
  distinctId: string,
): Promise<'deleted' | 'skipped' | 'failed'> {
  const apiKey = Deno.env.get('POSTHOG_PERSONAL_API_KEY');
  const projectId = Deno.env.get('POSTHOG_PROJECT_ID');
  const host = Deno.env.get('POSTHOG_HOST') ?? 'https://us.posthog.com';
  if (!apiKey || !projectId) {
    console.error(
      '[delete-account] POSTHOG_PERSONAL_API_KEY / POSTHOG_PROJECT_ID not set — PostHog person NOT deleted',
    );
    return 'skipped';
  }

  const headers = { Authorization: `Bearer ${apiKey}` };
  try {
    const lookup = await fetch(
      `${host}/api/projects/${projectId}/persons/?distinct_id=${encodeURIComponent(distinctId)}`,
      { headers },
    );
    if (!lookup.ok) {
      console.error(`[delete-account] PostHog person lookup failed: ${lookup.status}`);
      return 'failed';
    }
    const body = await lookup.json() as { results?: { id?: number | string }[] };
    const personId = body.results?.[0]?.id;
    if (personId == null) return 'deleted';

    const deletion = await fetch(
      `${host}/api/projects/${projectId}/persons/${personId}/?delete_events=true`,
      { method: 'DELETE', headers },
    );
    if (!deletion.ok && deletion.status !== 404) {
      console.error(`[delete-account] PostHog person deletion failed: ${deletion.status}`);
      return 'failed';
    }
    return 'deleted';
  } catch (error) {
    console.error('[delete-account] PostHog person deletion errored', error);
    return 'failed';
  }
}

function getAppleIdentities(user: User) {
  return (user.identities ?? []).filter(identity => identity.provider === 'apple');
}

function metadataIncludesApple(user: User): boolean {
  const provider = user.app_metadata?.provider;
  const providers = user.app_metadata?.providers;
  return provider === 'apple' || (Array.isArray(providers) && providers.includes('apple'));
}

async function readBody(req: Request): Promise<
  | { ok: true; value: DeleteAccountBody }
  | { ok: false; response: Response }
> {
  try {
    return { ok: true, value: await req.json() as DeleteAccountBody };
  } catch {
    return {
      ok: false,
      response: json(
        {
          error: 'Confirm with Apple before deleting this account.',
          code: 'apple_reauthentication_required',
        },
        409,
      ),
    };
  }
}

function readAppleConfig(): AppleServerConfig {
  const privateKey = Deno.env.get('APPLE_PRIVATE_KEY');
  const privateKeyBase64 = Deno.env.get('APPLE_PRIVATE_KEY_BASE64');
  let privateKeyPem = privateKey?.replace(/\\n/g, '\n') ?? '';

  if (!privateKeyPem && privateKeyBase64) {
    try {
      privateKeyPem = new TextDecoder().decode(
        Uint8Array.from(atob(privateKeyBase64), char => char.charCodeAt(0)),
      );
    } catch {
      throw new Error('APPLE_PRIVATE_KEY_BASE64 is invalid');
    }
  }

  const config = {
    teamId: Deno.env.get('APPLE_TEAM_ID') ?? '',
    keyId: Deno.env.get('APPLE_KEY_ID') ?? '',
    clientId: Deno.env.get('APPLE_NATIVE_CLIENT_ID') ?? '',
    privateKeyPem,
  };
  if (!config.teamId || !config.keyId || !config.clientId || !config.privateKeyPem) {
    throw new Error('Required Apple secrets are missing');
  }
  return config;
}

function appleFailureResponse(error: AppleRevocationError): Response {
  switch (error.failure) {
    case 'configuration':
      return json(
        {
          error: 'Apple account deletion is temporarily unavailable.',
          code: 'apple_configuration_error',
        },
        503,
      );
    case 'identity_mismatch':
      return json(
        {
          error: 'Use the same Apple Account that is connected to Selah.',
          code: 'apple_identity_mismatch',
        },
        409,
      );
    case 'reauthentication':
      return json(
        {
          error: error.message,
          code: 'apple_reauthentication_failed',
        },
        409,
      );
    case 'upstream':
      return json(
        {
          error: 'Apple could not revoke this authorization. Please try again.',
          code: 'apple_revocation_failed',
        },
        502,
      );
  }
}

function partialFailure(appleAuthorizationRevoked: boolean): Response {
  return json(
    {
      error: appleAuthorizationRevoked
        ? 'Apple access was revoked, but Selah could not finish deleting the account. Please try again.'
        : 'Selah could not finish deleting the account. Please try again.',
      code: 'account_deletion_partial_failure',
      appleAuthorizationRevoked,
    },
    500,
  );
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json',
    },
  });
}
