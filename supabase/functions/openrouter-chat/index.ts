// Supabase Edge Function: openrouter-chat
//
// Proxies AI chat completion calls so the OpenRouter API key is stored as a
// Supabase secret instead of being shipped inside the mobile app bundle.
//
// Deploy: supabase functions deploy openrouter-chat
// Secret: supabase secrets set OPENROUTER_API_KEY=...

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type ChatRequest = {
  model?: string;
  max_tokens?: number;
  temperature?: number;
  messages?: ChatMessage[];
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Missing Authorization header' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const openRouterKey = Deno.env.get('OPENROUTER_API_KEY');
  if (!supabaseUrl || !anonKey || !openRouterKey) {
    return json({ error: 'Server is missing required credentials' }, 500);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return json({ error: 'Invalid or expired session' }, 401);

  let body: ChatRequest;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return json({ error: 'Missing messages' }, 400);
  }
  if (body.messages.length > MAX_MESSAGES) {
    return json({ error: 'Too many messages' }, 400);
  }
  if (!checkRateLimit(user.id)) {
    return json({ error: 'Too many requests — please wait a moment and try again.' }, 429);
  }

  const messages = body.messages
    .filter((message): message is ChatMessage => (
      message &&
      (message.role === 'system' || message.role === 'user' || message.role === 'assistant') &&
      typeof message.content === 'string' &&
      message.content.trim().length > 0
    ))
    .map(message => ({ role: message.role, content: message.content.slice(0, 20000) }));

  if (messages.length !== body.messages.length) {
    return json({ error: 'Invalid messages' }, 400);
  }
  const totalChars = messages.reduce((sum, message) => sum + message.content.length, 0);
  if (totalChars > MAX_TOTAL_CHARS) {
    return json({ error: 'Request too large' }, 400);
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${openRouterKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://swzmhefuyoenphwpipmz.supabase.co',
      'X-Title': 'Selah Bible App',
    },
    body: JSON.stringify({
      model: resolveModel(body.model),
      // These are short, structured-output calls — reasoning tokens would
      // eat the budget and leave `content` empty, so turn reasoning off.
      reasoning: { enabled: false },
      max_tokens: clampInt(body.max_tokens, 1, 2000, 400),
      temperature: clampNumber(body.temperature, 0, 1.5, 0.4),
      messages,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => response.statusText);
    return json({ error: `OpenRouter request failed (${response.status}): ${text.slice(0, 300)}` }, 502);
  }

  const data = await response.json() as {
    choices?: {
      finish_reason?: string;
      message?: { content?: string; reasoning?: string; reasoning_content?: string };
    }[];
  };
  const choice = data.choices?.[0];
  const content = (
    choice?.message?.content?.trim() ||
    choice?.message?.reasoning_content?.trim() ||
    choice?.message?.reasoning?.trim() ||
    ''
  );
  if (!content) {
    return json({ error: `No response returned (finish_reason: ${choice?.finish_reason ?? 'unknown'})` }, 502);
  }

  return json({ content }, 200);
});

// Request-shape limits. The app's largest legitimate call is a passage chat:
// one system prompt + a passage (~18k chars) + a short back-and-forth.
const MAX_MESSAGES = 40;
const MAX_TOTAL_CHARS = 60_000;

// Best-effort per-user rate limit. The counter is per-isolate (resets on cold
// start and is not shared across instances), so this is burst protection, not
// hard quota enforcement — it still stops a tight request loop from running
// up the OpenRouter bill.
const RATE_LIMIT = 20; // requests
const RATE_WINDOW_MS = 60_000; // per minute
const rateBuckets = new Map<string, { count: number; windowStart: number }>();

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(userId);
  if (!bucket || now - bucket.windowStart >= RATE_WINDOW_MS) {
    rateBuckets.set(userId, { count: 1, windowStart: now });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= RATE_LIMIT;
}

// The app shipped a model id that does not exist on OpenRouter
// (`deepseek/deepseek-v4-flash`). OpenRouter ids are date-suffixed, so we map
// the bad/undated slugs to the real ones here. This lets the function be the
// single source of truth for model ids without requiring an app rebuild.
//
// Only allowlisted models are ever forwarded — the key belongs to the app
// owner, so an arbitrary client-chosen slug would let any signed-in user run
// expensive models on that account. Unknown slugs fall back to the default.
const MODEL_ALLOWLIST = new Map<string, string>([
  ['deepseek/deepseek-v4-flash', 'deepseek/deepseek-v4-flash-20260423'],
  ['deepseek/deepseek-v4-flash-20260423', 'deepseek/deepseek-v4-flash-20260423'],
  ['deepseek/deepseek-v4-pro', 'deepseek/deepseek-v4-pro-20260423'],
  ['deepseek/deepseek-v4-pro-20260423', 'deepseek/deepseek-v4-pro-20260423'],
]);

function resolveModel(requested: unknown): string {
  const DEFAULT = 'deepseek/deepseek-v4-flash-20260423';
  if (typeof requested !== 'string') return DEFAULT;
  return MODEL_ALLOWLIST.get(requested.trim()) ?? DEFAULT;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
