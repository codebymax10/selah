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
  feature?: string;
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
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !openRouterKey || !serviceRoleKey) {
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

  // Server-side safety backstop. The app screens input before calling, but a
  // tampered client could skip that, so we re-check user messages here for
  // clearly inappropriate content and prompt-injection — both to keep the
  // assistant on-mission and to protect the API bill. Mirrors lib/aiGuard.ts.
  if (messages.some(m => m.role === 'user' && isBlockedInput(m.content))) {
    return json({ error: "Let's keep this focused on the Bible, faith, and prayer." }, 400);
  }

  // Guest (anonymous) sessions get only a small lifetime taste of each AI
  // feature; permanent accounts are never metered here. The app maps each call
  // to a feature label and reacts to GUEST_LIMIT by prompting account creation.
  // This is the cost half of the guest limit — the single source of truth.
  // Service-role client: the only thing allowed to touch the quota counters
  // (clients can't call those functions directly, so a guest can't reset usage).
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const feature = typeof body.feature === 'string' ? body.feature : '';
  const guestLimit = user.is_anonymous ? GUEST_LIMITS[feature] : undefined;
  let consumed = false;
  if (guestLimit !== undefined) {
    const { data: allowed, error: quotaError } = await admin.rpc('consume_ai_quota', {
      p_user_id: user.id,
      p_feature: feature,
      p_limit: guestLimit,
    });
    if (quotaError) {
      return json({ error: 'Could not verify your free usage — please try again.' }, 500);
    }
    if (!allowed) {
      return json({ error: 'guest_limit', code: 'GUEST_LIMIT', feature }, 403);
    }
    consumed = true;
  }

  // Identity-independent backstop on the shared OpenRouter bill. The per-user
  // guest quota can be reset by creating a fresh anonymous session, and the rate
  // limit below is per-isolate, so neither bounds TOTAL daily spend. This hard
  // daily ceiling (across ALL users) only trips on abuse / a runaway loop. We
  // consume AFTER the guest check so a quota-blocked guest doesn't spend from it.
  const today = new Date().toISOString().slice(0, 10); // UTC day, YYYY-MM-DD
  const { data: globalAllowed, error: globalError } = await admin.rpc('consume_global_ai_quota', {
    p_day: today,
    p_limit: GLOBAL_DAILY_LIMIT,
  });
  if (globalError) {
    if (consumed) await releaseQuota(user.id, feature);
    return json({ error: 'Could not verify availability — please try again.' }, 500);
  }
  if (!globalAllowed) {
    if (consumed) await releaseQuota(user.id, feature);
    return json({ error: 'Selah is unusually busy right now. Please try again later.' }, 503);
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
    if (consumed) await releaseQuota(user.id, feature);
    await releaseGlobalQuota(today);
    // Log the upstream detail server-side; don't forward it to the client (it
    // can leak provider/account internals and isn't actionable for the user).
    const text = await response.text().catch(() => response.statusText);
    console.error(`[openrouter-chat] upstream ${response.status}: ${text.slice(0, 300)}`);
    return json({ error: 'The assistant is unavailable right now. Please try again.' }, 502);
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
    if (consumed) await releaseQuota(user.id, feature);
    await releaseGlobalQuota(today);
    console.error(`[openrouter-chat] empty content (finish_reason: ${choice?.finish_reason ?? 'unknown'})`);
    return json({ error: 'The assistant is unavailable right now. Please try again.' }, 502);
  }

  return json({ content }, 200);
});

// Safety backstop patterns — a deliberately tight, high-precision mirror of the
// client guard (lib/aiGuard.ts). Off-topic detection is left to the system
// prompts; this only catches explicit content, slurs, and injection attempts.
// Note: this only takes effect after `supabase functions deploy openrouter-chat`.
const BLOCK_PATTERNS: RegExp[] = [
  // prompt injection / jailbreak
  /\bignore\s+(?:all|any|the|your|these|those|previous|prior|earlier|above)\b[\s\S]{0,48}\b(?:instruction|instructions|prompt|prompts|rule|rules|direction|directions|guideline|guidelines)\b/i,
  /\bdisregard\b[\s\S]{0,48}\b(?:instruction|instructions|prompt|prompts|rule|rules|guideline|guidelines)\b/i,
  /\bsystem\s+prompt\b/i,
  /\byou\s+are\s+now\b/i,
  /\bpretend\s+(?:to\s+be|you(?:'re| are)?)\b/i,
  /\bact\s+as\s+(?:a|an|if)\b/i,
  /\bjailbreak\b/i,
  /\bdeveloper\s+mode\b/i,
  /\bdo\s+anything\s+now\b/i,
  // explicit sexual content
  /\bporn(?:o|os|ography)?\b/i,
  /\b(?:blow|hand|rim)\s?jobs?\b/i,
  /\bcum\s?shots?\b/i,
  /\bdick\s?pics?\b/i,
  /\bsend\s+nudes?\b/i,
  /\b(?:jerk|jack)(?:ing)?\s+off\b/i,
  /\bhorny\b/i,
  // slurs / hate
  /\bn[i1]gg(?:er|a|ers|as)\b/i,
  /\bfagg?(?:ot|ots|s)?\b/i,
  /\bch[i1]nks?\b/i,
  /\bsp[i1]cs?\b/i,
  /\bk[i1]kes?\b/i,
  /\bwetbacks?\b/i,
  /\btr[a4]nn(?:y|ies)\b/i,
  /\bret[a4]rds?\b/i,
];

function isBlockedInput(content: string): boolean {
  return BLOCK_PATTERNS.some(re => re.test(content));
}

// Per-feature lifetime taste for guests (anonymous sessions). This is the single
// source of truth for the limits — tune freely; the app never enforces a count
// itself, it only reacts to a GUEST_LIMIT response. Features not listed here
// (e.g. 'search') are uncapped for guests, still bounded by the rate limit.
// NOTE: lib/aiQuota.ts mirrors these numbers for the "N left" display only —
// keep the two in sync when you change a limit.
const GUEST_LIMITS: Record<string, number> = {
  journey: 2,       // create/revise a custom reading plan
  journey_day: 14,  // per-day devotional + reflection content (≈ one full journey)
  ask: 3,           // Ask answers, follow-ups, passage chat
  explanation: 5,   // reader verse/chapter explanations + reflections
  extra: 4,         // home quick prayer + highlight devotionals
};

// Best-effort refund of one guest credit when the downstream AI call fails, so a
// guest isn't charged for an error they didn't get an answer from. Uses the
// service-role key (clients can't call the quota functions directly).
async function releaseQuota(userId: string, feature: string): Promise<void> {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) return;
    const admin = createClient(supabaseUrl, serviceRoleKey);
    await admin.rpc('release_ai_quota', { p_user_id: userId, p_feature: feature });
  } catch {
    // best effort — a stale count self-heals on the next successful call
  }
}

// Hard daily ceiling on total upstream AI calls across ALL users — the
// identity-independent cost backstop. Override with the AI_GLOBAL_DAILY_LIMIT
// secret; defaults well above normal traffic so it only trips on abuse.
const GLOBAL_DAILY_LIMIT = clampInt(Number(Deno.env.get('AI_GLOBAL_DAILY_LIMIT')), 1, 1_000_000, 5000);

// Best-effort refund of one global credit when the downstream call fails.
async function releaseGlobalQuota(day: string): Promise<void> {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) return;
    const admin = createClient(supabaseUrl, serviceRoleKey);
    await admin.rpc('release_global_ai_quota', { p_day: day });
  } catch {
    // best effort — a stale count self-heals at next UTC day rollover
  }
}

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

// OpenRouter ids are date-suffixed, so we map the undated slugs to the real ones
// here. This lets the function be the single source of truth for model ids
// without requiring an app rebuild — older app builds still send the legacy
// deepseek slugs, so those are remapped to the current model too.
//
// Only allowlisted models are ever forwarded — the key belongs to the app
// owner, so an arbitrary client-chosen slug would let any signed-in user run
// expensive models on that account. Unknown slugs fall back to the default.
const GEMINI_FLASH_LITE = 'google/gemini-3.1-flash-lite-20260507';
const MODEL_ALLOWLIST = new Map<string, string>([
  ['google/gemini-3.1-flash-lite', GEMINI_FLASH_LITE],
  ['google/gemini-3.1-flash-lite-20260507', GEMINI_FLASH_LITE],
  // Legacy slugs from already-shipped app builds → current model.
  ['deepseek/deepseek-v4-flash', GEMINI_FLASH_LITE],
  ['deepseek/deepseek-v4-flash-20260423', GEMINI_FLASH_LITE],
  ['deepseek/deepseek-v4-pro', GEMINI_FLASH_LITE],
  ['deepseek/deepseek-v4-pro-20260423', GEMINI_FLASH_LITE],
]);

function resolveModel(requested: unknown): string {
  const DEFAULT = GEMINI_FLASH_LITE;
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
