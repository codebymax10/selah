// Supabase Edge Function: delete-account
//
// Permanently deletes the calling user's auth account. The mobile app's anon
// key cannot delete users, so this runs with the service-role key (never shipped
// to the client) and only ever deletes the user identified by their own JWT.
//
// Deploy:   supabase functions deploy delete-account
// Invoke:   supabase.functions.invoke('delete-account')  (app passes the user JWT automatically)
//
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are injected
// automatically into the function's environment by Supabase.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return json({ error: 'Missing Authorization header' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'Server is missing Supabase credentials' }, 500);
  }

  // Identify the caller from their own JWT.
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) {
    return json({ error: 'Invalid or expired session' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  // support_messages.user_id is ON DELETE SET NULL, so deleting the auth user
  // would leave the user's feedback rows behind with their email/name/message
  // intact — residual PII surviving a "permanent" deletion. Hard-delete those
  // first (and bail if it fails, since the whole flow is retry-safe and we'd
  // rather block than half-delete). All other user tables are ON DELETE CASCADE
  // and are removed by deleteUser below.
  const { error: supportError } = await adminClient
    .from('support_messages')
    .delete()
    .eq('user_id', user.id);
  if (supportError) {
    console.error('[delete-account] support_messages cleanup failed', supportError);
    return json({ error: 'Could not delete account. Please try again.' }, 500);
  }

  // Delete the account with the service-role key.
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error('[delete-account] deleteUser failed', deleteError);
    return json({ error: 'Could not delete account. Please try again.' }, 500);
  }

  return json({ success: true }, 200);
});

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
