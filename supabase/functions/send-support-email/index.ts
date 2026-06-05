// Supabase Edge Function: send-support-email
//
// Receives an in-app support message (feedback or problem report) and emails it
// to the Selah inbox via Resend. Keeps the email provider key as a Supabase
// secret instead of shipping it in the app bundle.
//
// Deploy:  supabase functions deploy send-support-email --no-verify-jwt
// Secrets: supabase secrets set RESEND_API_KEY=...
//          supabase secrets set SUPPORT_TO_EMAIL=maksimten0709w@gmail.com   (optional; defaults below)
//          supabase secrets set SUPPORT_FROM_EMAIL=onboarding@resend.dev    (optional; defaults below)
//
// `--no-verify-jwt` lets signed-out guests send feedback too. The anon key is
// still required to reach the function.

const DEFAULT_TO = 'maksimten0709w@gmail.com';
const DEFAULT_FROM = 'Selah Support <onboarding@resend.dev>';

type SupportPayload = {
  kind?: 'feedback' | 'problem';
  message?: string;
  fromEmail?: string | null;
  fromName?: string | null;
  appVersion?: string | null;
  platform?: string | null;
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (!resendKey) return json({ error: 'Server is missing email credentials' }, 500);

  const to = Deno.env.get('SUPPORT_TO_EMAIL') ?? DEFAULT_TO;
  const from = Deno.env.get('SUPPORT_FROM_EMAIL') ?? DEFAULT_FROM;

  let body: SupportPayload;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const message = (body.message ?? '').trim();
  if (!message) return json({ error: 'Message is empty' }, 400);
  if (message.length > 5000) return json({ error: 'Message is too long' }, 400);

  const kind = body.kind === 'problem' ? 'problem' : 'feedback';
  const subject = kind === 'problem' ? 'Selah · Problem report' : 'Selah · Feedback';

  const meta = [
    body.fromName ? `Name: ${body.fromName}` : null,
    body.fromEmail ? `Email: ${body.fromEmail}` : 'Email: (guest / not provided)',
    body.appVersion ? `App version: ${body.appVersion}` : null,
    body.platform ? `Platform: ${body.platform}` : null,
  ].filter(Boolean).join('\n');

  const text = `${message}\n\n———\n${meta}`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text,
      ...(body.fromEmail ? { reply_to: body.fromEmail } : {}),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return json({ error: 'Email provider rejected the request', detail }, 502);
  }

  return json({ success: true }, 200);
});

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}
