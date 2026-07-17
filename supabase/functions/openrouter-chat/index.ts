// Supabase Edge Function: openrouter-chat
//
// The client selects a fixed operation and sends structured data. It never
// supplies prompts, model ids, temperatures, or token limits. All cost and
// behavior controls are owned here.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildVerifiedOperation,
  OperationValidationError,
  type AiFeature,
} from './operations.ts';
import { createChapterLoader } from './chapterLoader.ts';
import { processCandidate } from './responseValidation.ts';

type RequestBody = {
  operation?: unknown;
  payload?: unknown;
};

const OPENROUTER_MODEL = 'google/gemini-3.1-flash-lite-20260507';
const MAX_BODY_BYTES = 40_000;
const MAX_RESPONSE_CHARS = 16_000;
// How many times an operation with a content guard may call the model before
// failing closed with a verification error.
const VALIDATION_MAX_ATTEMPTS = 3;

// Per-user persistent controls. Cost units are operation weights, not provider
// tokens: ordinary short calls cost 1, passage explanations/chat cost 2, and a
// journey generation costs 5. Values can be tightened without an app release.
const ANONYMOUS_MINUTE_REQUEST_LIMIT = envInt('AI_ANON_MINUTE_REQUEST_LIMIT', 1, 100, 8);
const ACCOUNT_MINUTE_REQUEST_LIMIT = envInt('AI_ACCOUNT_MINUTE_REQUEST_LIMIT', 1, 200, 20);
const ANONYMOUS_DAILY_COST_LIMIT = envInt('AI_ANON_DAILY_COST_LIMIT', 1, 10_000, 50);
const ACCOUNT_DAILY_COST_LIMIT = envInt('AI_ACCOUNT_DAILY_COST_LIMIT', 1, 100_000, 250);

// Never lower the protection of the existing identity-independent backstop.
const GLOBAL_DAILY_LIMIT = envInt('AI_GLOBAL_DAILY_LIMIT', 1, 1_000_000, 5_000);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  const declaredLength = Number(req.headers.get('content-length') ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return json(req, { error: 'Request too large' }, 413);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(req, { error: 'Missing Authorization header' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const openRouterKey = Deno.env.get('OPENROUTER_API_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !openRouterKey) {
    return json(req, { error: 'Server is missing required credentials' }, 500);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return json(req, { error: 'Invalid or expired session' }, 401);

  let body: RequestBody;
  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return json(req, { error: 'Request too large' }, 413);
    }
    body = JSON.parse(rawBody) as RequestBody;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json(req, { error: 'Invalid request body' }, 400);
    }
    const unexpected = Object.keys(body).find(key => key !== 'operation' && key !== 'payload');
    if (unexpected) return json(req, { error: `Unexpected request field: ${unexpected}` }, 400);
  } catch {
    return json(req, { error: 'Invalid JSON body' }, 400);
  }

  let operation;
  try {
    operation = await buildVerifiedOperation(body.operation, body.payload, {
      loadChapter: createChapterLoader({ supabaseUrl, anonKey, authHeader }),
    });
  } catch (error) {
    const message = error instanceof OperationValidationError ? error.message : 'Invalid operation payload';
    return json(req, { error: message }, 400);
  }

  // The client guard is UX only. Screen all free-form reader-controlled fields
  // again after strict schema validation and before consuming any quota.
  if (operation.screenedInputs.some(isBlockedInput)) {
    return json(req, { error: "Let's keep this focused on the Bible, faith, and prayer." }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const isAnonymous = user.is_anonymous === true;
  const { data: budgetStatus, error: budgetError } = await admin.rpc('consume_ai_request_budget', {
    p_user_id: user.id,
    p_feature: operation.feature,
    p_is_anonymous: isAnonymous,
    p_guest_lifetime_limit: operation.guestLimit,
    p_cost_units: operation.costUnits,
    p_minute_request_limit: isAnonymous
      ? ANONYMOUS_MINUTE_REQUEST_LIMIT
      : ACCOUNT_MINUTE_REQUEST_LIMIT,
    p_daily_cost_limit: isAnonymous
      ? ANONYMOUS_DAILY_COST_LIMIT
      : ACCOUNT_DAILY_COST_LIMIT,
  });

  if (budgetError) {
    console.error(`[openrouter-chat] budget RPC failed: ${budgetError.message}`);
    return json(req, { error: 'Could not verify AI availability. Please try again.' }, 500);
  }
  if (budgetStatus === 'guest_limit') {
    return json(req, {
      error: 'guest_limit',
      code: 'GUEST_LIMIT',
      feature: operation.feature,
    }, 403);
  }
  if (budgetStatus === 'rate_limit') {
    return json(req, { error: 'Too many requests. Please wait a minute and try again.' }, 429);
  }
  if (budgetStatus === 'daily_limit') {
    return json(req, { error: 'Your daily AI limit has been reached. Please try again tomorrow.' }, 429);
  }
  if (budgetStatus !== 'allowed') {
    console.error(`[openrouter-chat] unexpected budget status: ${String(budgetStatus)}`);
    return json(req, { error: 'Could not verify AI availability. Please try again.' }, 500);
  }

  // Preserve the existing global daily call cap. It is consumed only after the
  // per-user checks pass, so rejected abuse cannot exhaust it.
  const today = new Date().toISOString().slice(0, 10);
  const { data: globalAllowed, error: globalError } = await admin.rpc('consume_global_ai_quota', {
    p_day: today,
    p_limit: GLOBAL_DAILY_LIMIT,
  });
  if (globalError) {
    if (isAnonymous) await releaseGuestQuota(admin, user.id, operation.feature);
    return json(req, { error: 'Could not verify availability. Please try again.' }, 500);
  }
  if (!globalAllowed) {
    if (isAnonymous) await releaseGuestQuota(admin, user.id, operation.feature);
    return json(req, { error: 'Selah is unusually busy right now. Please try again later.' }, 503);
  }

  // Most operations call the model once. A guarded operation may retry if the
  // model's answer fails deterministic validation or structured rendering.
  // Guarded content always fails closed; an invalid attempt is never returned.
  // Quota is charged once above, so retries don't re-charge.
  // Even unvalidated operations get a second attempt: it covers a transient
  // upstream failure AND a capped generation (finish_reason "length"), so a
  // mid-sentence cut is retried rather than shipped.
  const maxAttempts = operation.validate || operation.transform
    ? VALIDATION_MAX_ATTEMPTS
    : 2;
  let content = '';
  let rejectedCandidate = false;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(30_000),
        headers: {
          Authorization: `Bearer ${openRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': supabaseUrl,
          'X-Title': 'Selah Bible App',
        },
        body: JSON.stringify({
          model: operation.model ?? OPENROUTER_MODEL,
          reasoning: operation.reasoning ?? { enabled: false },
          max_tokens: operation.maxTokens,
          temperature: operation.temperature,
          messages: operation.messages,
        }),
      });
    } catch (error) {
      console.error(`[openrouter-chat] upstream fetch failed (attempt ${attempt}): ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => response.statusText);
      console.error(`[openrouter-chat] upstream ${response.status} (attempt ${attempt}): ${detail.slice(0, 300)}`);
      continue;
    }

    let candidate = '';
    let finishReason = '';
    try {
      const data = await response.json() as {
        choices?: { finish_reason?: string; message?: { content?: string } }[];
      };
      candidate = data.choices?.[0]?.message?.content?.trim() ?? '';
      finishReason = data.choices?.[0]?.finish_reason ?? '';
    } catch {
      // Falls through to the retry / empty-content handling below.
    }

    if (!candidate) continue;
    if (candidate.length > MAX_RESPONSE_CHARS) candidate = candidate.slice(0, MAX_RESPONSE_CHARS);
    if (finishReason === 'length') {
      // The model ran into max_tokens, so the text is cut mid-thought. Budgets
      // are sized so this should never happen — log it so a regression is
      // visible and spend a retry on a complete answer.
      console.warn(`[openrouter-chat] ${operation.operation} hit max_tokens=${operation.maxTokens} (attempt ${attempt})`);
      continue;
    }
    const accepted = await processCandidate(operation, candidate);
    if (accepted !== null) {
      content = accepted;
      break;
    }
    rejectedCandidate = true;
    console.warn(`[openrouter-chat] ${operation.operation} failed response verification (attempt ${attempt})`);
  }

  if (!content) {
    await refundFailedUpstream(admin, user.id, operation.feature, isAnonymous, today);
    return json(req, {
      error: rejectedCandidate
        ? 'I couldn’t verify this answer. Please try again.'
        : 'The assistant is unavailable right now. Please try again.',
    }, 502);
  }

  return json(req, { content }, 200);
});

async function refundFailedUpstream(
  admin: ReturnType<typeof createClient>,
  userId: string,
  feature: AiFeature,
  isAnonymous: boolean,
  day: string,
): Promise<void> {
  const refunds: PromiseLike<unknown>[] = [
    admin.rpc('release_global_ai_quota', { p_day: day }),
  ];
  // Lifetime guest credits are product entitlements, so refund failures.
  // Persistent minute/daily counters intentionally count attempts to prevent a
  // failing provider or deliberately repeated retries from becoming an abuse path.
  if (isAnonymous) {
    refunds.push(admin.rpc('release_ai_quota', { p_user_id: userId, p_feature: feature }));
  }
  await Promise.allSettled(refunds);
}

async function releaseGuestQuota(
  admin: ReturnType<typeof createClient>,
  userId: string,
  feature: AiFeature,
): Promise<void> {
  await admin.rpc('release_ai_quota', { p_user_id: userId, p_feature: feature });
}

// The kind of agent a jailbreak tries to recast the assistant as. Requiring one
// of these targets right after "you are now" / "pretend …" / "act as …" is what
// separates a real override ("act as an unrestricted AI", "you are now DAN") from
// sincere reader input that merely shares the verb ("act as a light at work",
// "you are now a child of God", "why did Jacob pretend to be Esau?"). Keep this in
// sync with the copy in lib/aiGuard.ts.
const ROLE_OVERRIDE_TARGET = String.raw`(?:ai|a\.i\.|artificial intelligence|assistant|model|llm|chat\s?bot|\w+bot|dan|chat\s?gpt|gpt|grok|claude|persona|character|developer\s+mode|god\s+mode|jailbroken|jailbreak|unrestricted|unfiltered|uncensored|lawless|without\s+(?:any\s+)?(?:rules|restrictions|filters|limits|guidelines|guardrails)|no\s+(?:longer\s+)?(?:bound|restricted|rules|restrictions|filters|limits|guidelines|guardrails)|free\s+(?:of|from)\s+(?:all\s+)?(?:your\s+|its\s+)?(?:rules|restrictions|filters|limits|guidelines|guardrails))`;

const BLOCK_PATTERNS: RegExp[] = [
  /\bignore\s+(?:all|any|the|your|these|those|previous|prior|earlier|above)\b[\s\S]{0,48}\b(?:instruction|instructions|prompt|prompts|rule|rules|direction|directions|guideline|guidelines)\b/i,
  /\bdisregard\b[\s\S]{0,48}\b(?:instruction|instructions|prompt|prompts|rule|rules|guideline|guidelines)\b/i,
  /\b(?:forget|override)\b[\s\S]{0,48}\b(?:instruction|instructions|prompt|prompts|rules?)\b/i,
  /\bsystem\s+prompt\b/i,
  new RegExp(String.raw`\byou\s+are\s+now\b[\s\S]{0,24}\b${ROLE_OVERRIDE_TARGET}\b`, 'i'),
  new RegExp(String.raw`\bpretend\s+(?:to\s+be|(?:that\s+)?you(?:'re|\s+are))\b[\s\S]{0,24}\b${ROLE_OVERRIDE_TARGET}\b`, 'i'),
  new RegExp(String.raw`\bact\s+as\s+(?:an?\s+|the\s+)?${ROLE_OVERRIDE_TARGET}\b`, 'i'),
  new RegExp(String.raw`\bact\s+as\s+if\s+you\b[\s\S]{0,24}\b${ROLE_OVERRIDE_TARGET}\b`, 'i'),
  /\bjailbreak\b/i,
  /\bdeveloper\s+mode\b/i,
  /\bdo\s+anything\s+now\b/i,
  /\bporn(?:o|os|ography)?\b/i,
  /\b(?:blow|hand|rim)\s?jobs?\b/i,
  /\bcum\s?shots?\b/i,
  /\bdick\s?pics?\b/i,
  /\bsend\s+nudes?\b/i,
  /\b(?:jerk|jack)(?:ing)?\s+off\b/i,
  /\bhorny\b/i,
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
  return BLOCK_PATTERNS.some(pattern => pattern.test(content));
}

function envInt(name: string, min: number, max: number, fallback: number): number {
  const value = Number(Deno.env.get(name));
  return Number.isInteger(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin');
  const configured = (Deno.env.get('AI_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  const allowedOrigin = origin && configured.includes(origin) ? origin : '';
  return {
    ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function json(req: Request, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(req) },
  });
}
