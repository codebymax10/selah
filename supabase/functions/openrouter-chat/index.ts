// Supabase Edge Function: openrouter-chat
//
// The client selects a fixed operation and sends structured data. It never
// supplies prompts, model ids, temperatures, or token limits. All cost and
// behavior controls are owned here.

import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildAskPipeline,
  buildVerifiedOperation,
  isAskPipelineOperation,
  OperationValidationError,
  type AiFeature,
  type AskPipeline,
  type BuiltOperation,
} from './operations.ts';
import { createChapterLoader } from './chapterLoader.ts';
import { processCandidate } from './responseValidation.ts';
import {
  extraDailyCostUnits,
  newAttemptLedger,
  refundableGlobalCredits,
  type AttemptLedger,
} from './usageAccounting.ts';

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
// Real use is ~10–200 a day; 20,000 leaves room for a launch spike while still
// capping a runaway day (each unit is one upstream model call).
const GLOBAL_DAILY_LIMIT = envInt('AI_GLOBAL_DAILY_LIMIT', 1, 1_000_000, 20_000);

// Idempotency. The app sends one request id per question and reuses it for the
// retry it makes when a request dies at the network layer, so the retry must
// never buy a second generation or spend a second guest credit.
const REQUEST_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REQUEST_ID_HEADER = 'x-selah-request-id';
// How long a duplicate waits for the original attempt it collided with, kept
// just inside the client's own deadline for the same operation so the reader
// receives the first attempt's answer instead of an error.
const DUPLICATE_WAIT_MS = 55_000;
const JOURNEY_DUPLICATE_WAIT_MS = 90_000;
const DUPLICATE_POLL_MS = 700;

// One request's worth of work behind the shared auth / quota / idempotency
// gate: a single operation, or Ask in one trip (search + answer).
type Job = {
  feature: AiFeature;
  guestLimit: number;
  costUnits: number;
  screenedInputs: string[];
  // Charged per generation beyond `coveredAttempts`.
  attemptCost: number;
  coveredAttempts: number;
  run: (ctx: RunContext) => Promise<JobResult>;
};

type JobResult = {
  content: string;
  // Some generation failed verification (vs. the provider being unavailable).
  rejected: boolean;
  // An answer that spent no answer generation (an off-topic Ask) hands the
  // guest's lifetime credit back, as the separate search call never took one.
  releaseGuestCredit?: boolean;
};

type RunContext = {
  admin: SupabaseClient;
  openRouterKey: string;
  supabaseUrl: string;
  today: string;
  ledger: AttemptLedger;
};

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

  const loadChapter = createChapterLoader({ supabaseUrl, anonKey, authHeader });
  let job: Job;
  try {
    job = isAskPipelineOperation(body.operation)
      ? askPipelineJob(buildAskPipeline(body.operation, body.payload, { loadChapter }))
      : singleOperationJob(await buildVerifiedOperation(body.operation, body.payload, { loadChapter }));
  } catch (error) {
    const message = error instanceof OperationValidationError ? error.message : 'Invalid operation payload';
    return json(req, { error: message }, 400);
  }

  // The client guard is UX only. Screen all free-form reader-controlled fields
  // again after strict schema validation and before consuming any quota.
  if (job.screenedInputs.some(isBlockedInput)) {
    return json(req, { error: "Let's keep this focused on the Bible, faith, and prayer." }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const isAnonymous = user.is_anonymous === true;

  // Claim this request id before any quota is spent. A retry of the same
  // question either replays the stored answer or waits for the attempt that is
  // still running; only a first attempt goes on to charge and generate.
  const requestId = readRequestId(req);
  const claim = requestId
    ? await claimRequest(admin, requestId, user.id, duplicateWaitMs(job.feature))
    : { kind: 'unclaimed' as const };
  if (claim.kind === 'replay') return json(req, { content: claim.content }, 200);
  if (claim.kind === 'conflict') {
    return json(req, { error: 'Could not verify this request. Please try again.' }, 409);
  }
  if (claim.kind === 'busy') {
    return json(req, {
      error: 'Your last request is still being answered. Please wait a moment.',
    }, 429);
  }
  const holdsClaim = claim.kind === 'claimed' && requestId !== null;
  let claimResolved = false;

  try {
    const { data: budgetStatus, error: budgetError } = await admin.rpc('consume_ai_request_budget', {
      p_user_id: user.id,
      p_feature: job.feature,
      p_is_anonymous: isAnonymous,
      p_guest_lifetime_limit: job.guestLimit,
      p_cost_units: job.costUnits,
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
        feature: job.feature,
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
    // per-user checks pass, so rejected abuse cannot exhaust it. One credit is
    // consumed per UPSTREAM ATTEMPT, not per request, so the ceiling bounds the
    // generations actually paid for even when a request has to retry.
    const today = new Date().toISOString().slice(0, 10);
    const ledger = newAttemptLedger();
    const { data: globalAllowed, error: globalError } = await admin.rpc('consume_global_ai_quota', {
      p_day: today,
      p_limit: GLOBAL_DAILY_LIMIT,
    });
    if (globalError) {
      if (isAnonymous) await releaseGuestQuota(admin, user.id, job.feature);
      return json(req, { error: 'Could not verify availability. Please try again.' }, 500);
    }
    if (!globalAllowed) {
      if (isAnonymous) await releaseGuestQuota(admin, user.id, job.feature);
      return json(req, { error: 'Selah is unusually busy right now. Please try again later.' }, 503);
    }
    ledger.globalCredits += 1;

    const result = await job.run({ admin, openRouterKey, supabaseUrl, today, ledger });
    const content = result.content;

    // Bill the extra generations this request needed, on success and failure
    // alike: the tokens were spent either way. Leaving them uncounted is what
    // let a request that reliably fails verification cost up to three times its
    // budgeted weight while the guest's lifetime credit was handed back.
    const extraCost = extraDailyCostUnits(ledger, job.attemptCost, job.coveredAttempts);
    if (extraCost > 0) {
      const { error: chargeError } = await admin.rpc('charge_ai_daily_cost', {
        p_user_id: user.id,
        p_cost_units: extraCost,
      });
      if (chargeError) {
        console.error(`[openrouter-chat] extra cost charge failed: ${chargeError.message}`);
      }
    }

    if (!content) {
      await refundFailedUpstream(
        admin,
        user.id,
        job.feature,
        isAnonymous,
        today,
        refundableGlobalCredits(ledger),
      );
      return json(req, {
        error: result.rejected
          ? 'I couldn’t verify this answer. Please try again.'
          : 'The assistant is unavailable right now. Please try again.',
      }, 502);
    }

    if (result.releaseGuestCredit && isAnonymous) {
      await releaseGuestQuota(admin, user.id, job.feature);
    }

    if (holdsClaim) {
      const { error: finishError } = await admin.rpc('finish_ai_request', {
        p_request_id: requestId,
        p_user_id: user.id,
        p_content: content,
      });
      if (finishError) {
        console.error(`[openrouter-chat] storing request result failed: ${finishError.message}`);
      } else {
        claimResolved = true;
      }
    }

    return json(req, { content }, 200);
  } finally {
    // Any outcome other than a stored answer frees the id, so the client's
    // retry is a genuine new attempt rather than a replay of a failure.
    if (holdsClaim && !claimResolved) {
      await admin
        .rpc('release_ai_request', { p_request_id: requestId, p_user_id: user.id })
        .then(({ error }) => {
          if (error) console.error(`[openrouter-chat] releasing request claim failed: ${error.message}`);
        });
    }
  }
});

function singleOperationJob(operation: BuiltOperation): Job {
  return {
    feature: operation.feature,
    guestLimit: operation.guestLimit,
    costUnits: operation.costUnits,
    screenedInputs: operation.screenedInputs,
    attemptCost: operation.costUnits,
    coveredAttempts: 1,
    run: (ctx) => runModel(operation, ctx),
  };
}

// Ask in one trip: the search generation, the verse lookups, and the answer
// generation run back to back here instead of across three app round trips.
// The content is JSON the app unpacks: {answer, passages} or {offTopic: true}.
function askPipelineJob(pipeline: AskPipeline): Job {
  return {
    feature: pipeline.feature,
    guestLimit: pipeline.guestLimit,
    costUnits: pipeline.costUnits,
    screenedInputs: pipeline.screenedInputs,
    attemptCost: 1,
    coveredAttempts: pipeline.coveredAttempts,
    run: async (ctx) => {
      const search = await runModel(pipeline.search, ctx);
      if (!search.content && !pipeline.searchOptional) return search;

      let step;
      try {
        step = await pipeline.answer(search.content || null);
      } catch (error) {
        console.error(`[openrouter-chat] ${pipeline.operation} could not load its verses: ${error instanceof Error ? error.message : String(error)}`);
        return { content: '', rejected: false };
      }
      if (step.kind === 'off_topic') {
        return { content: JSON.stringify({ offTopic: true }), rejected: false, releaseGuestCredit: true };
      }

      // The answer is a second generation, so it takes its own global credit.
      if (!await consumeGlobalCredit(ctx)) {
        console.warn(`[openrouter-chat] global cap stopped the answer step of ${pipeline.operation}`);
        return { content: '', rejected: false };
      }
      const answer = await runModel(step.operation, ctx);
      if (!answer.content) return { content: '', rejected: search.rejected || answer.rejected };
      return {
        content: JSON.stringify({ answer: answer.content, passages: step.shown }),
        rejected: false,
      };
    },
  };
}

async function consumeGlobalCredit(ctx: RunContext): Promise<boolean> {
  const { data: allowed, error } = await ctx.admin.rpc('consume_global_ai_quota', {
    p_day: ctx.today,
    p_limit: GLOBAL_DAILY_LIMIT,
  });
  if (error || !allowed) return false;
  ctx.ledger.globalCredits += 1;
  return true;
}

// One generation, with retries. Most operations call the model once. A guarded
// operation may retry if the model's answer fails deterministic validation or
// structured rendering. Guarded content always fails closed; an invalid attempt
// is never returned. The first attempt's global credit is taken by the caller;
// each retry takes its own. Even unvalidated operations get a second attempt:
// it covers a transient upstream failure AND a capped generation (finish_reason
// "length"), so a mid-sentence cut is retried rather than shipped.
async function runModel(operation: BuiltOperation, ctx: RunContext): Promise<JobResult> {
  const maxAttempts = operation.validate || operation.transform
    ? VALIDATION_MAX_ATTEMPTS
    : 2;
  let rejectedCandidate = false;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (attempt > 1 && !await consumeGlobalCredit(ctx)) {
      console.warn(`[openrouter-chat] global cap stopped retry ${attempt} for ${operation.operation}`);
      break;
    }

    let response: Response;
    try {
      response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(30_000),
        headers: {
          Authorization: `Bearer ${ctx.openRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': ctx.supabaseUrl,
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
    // The provider produced a completion, so this attempt generated tokens and
    // cost money — whether or not the answer survives verification below.
    ctx.ledger.billedAttempts += 1;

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
    const accepted = await processCandidate(operation, candidate, {
      finalAttempt: attempt === maxAttempts,
    });
    if (accepted !== null) return { content: accepted, rejected: rejectedCandidate };
    rejectedCandidate = true;
    // The rejected text is the only evidence of WHICH verification rule an
    // answer keeps tripping, so log a slice of it alongside the failure.
    console.warn(`[openrouter-chat] ${operation.operation} failed response verification (attempt ${attempt}): ${candidate.slice(0, 700)}`);
  }
  return { content: '', rejected: rejectedCandidate };
}

function readRequestId(req: Request): string | null {
  const value = req.headers.get(REQUEST_ID_HEADER)?.trim() ?? '';
  return REQUEST_ID_RE.test(value) ? value.toLowerCase() : null;
}

function duplicateWaitMs(feature: AiFeature): number {
  return feature === 'journey' ? JOURNEY_DUPLICATE_WAIT_MS : DUPLICATE_WAIT_MS;
}

type ClaimOutcome =
  // This request owns the id and must produce the answer.
  | { kind: 'claimed' }
  // A duplicate whose original already finished: hand back the stored answer.
  | { kind: 'replay'; content: string }
  // A duplicate whose original is still running and did not finish in time.
  | { kind: 'busy' }
  // The id belongs to another user — never serve one user's answer to another.
  | { kind: 'conflict' }
  // Bookkeeping is unavailable; run the request without idempotency rather than
  // refusing to answer.
  | { kind: 'unclaimed' };

async function claimRequest(
  admin: SupabaseClient,
  requestId: string,
  userId: string,
  waitMs: number,
): Promise<ClaimOutcome> {
  const first = await claimOnce(admin, requestId, userId);
  if (first.kind !== 'busy') return first;

  // A duplicate that collided with a still-running original. Waiting for that
  // attempt costs nothing and gives the reader the answer they already paid
  // for, instead of a second charge or an error.
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, DUPLICATE_POLL_MS));
    const { data, error } = await admin.rpc('peek_ai_request', {
      p_request_id: requestId,
      p_user_id: userId,
    });
    if (error) {
      console.error(`[openrouter-chat] peek_ai_request failed: ${error.message}`);
      return { kind: 'unclaimed' };
    }
    const row = firstRow(data);
    if (row?.status === 'done' && typeof row.content === 'string' && row.content) {
      return { kind: 'replay', content: row.content };
    }
    if (row?.status === 'missing') {
      // The original failed and released the id: take it over and answer.
      const retaken = await claimOnce(admin, requestId, userId);
      if (retaken.kind !== 'busy') return retaken;
    }
  }
  return { kind: 'busy' };
}

async function claimOnce(
  admin: SupabaseClient,
  requestId: string,
  userId: string,
): Promise<ClaimOutcome> {
  const { data, error } = await admin.rpc('claim_ai_request', {
    p_request_id: requestId,
    p_user_id: userId,
  });
  if (error) {
    console.error(`[openrouter-chat] claim_ai_request failed: ${error.message}`);
    return { kind: 'unclaimed' };
  }
  const row = firstRow(data);
  if (row?.status === 'claimed') return { kind: 'claimed' };
  if (row?.status === 'conflict') return { kind: 'conflict' };
  if (row?.status === 'done' && typeof row.content === 'string' && row.content) {
    return { kind: 'replay', content: row.content };
  }
  if (row?.status === 'in_flight') return { kind: 'busy' };
  return { kind: 'unclaimed' };
}

function firstRow(data: unknown): { status?: string; content?: unknown } | null {
  if (Array.isArray(data)) return (data[0] as { status?: string } | undefined) ?? null;
  if (data && typeof data === 'object') return data as { status?: string };
  return null;
}

async function refundFailedUpstream(
  admin: SupabaseClient,
  userId: string,
  feature: AiFeature,
  isAnonymous: boolean,
  day: string,
  globalCredits: number,
): Promise<void> {
  // Only credits for attempts that never reached the provider are given back.
  // A generation the provider actually performed stays counted against the
  // global ceiling even though the answer was unusable, so a failing request
  // can never be an unbounded source of free upstream calls.
  const refunds: PromiseLike<unknown>[] = [];
  for (let credit = 0; credit < globalCredits; credit += 1) {
    refunds.push(admin.rpc('release_global_ai_quota', { p_day: day }));
  }
  // Lifetime guest credits are product entitlements, so refund failures.
  // Persistent minute/daily counters intentionally count attempts to prevent a
  // failing provider or deliberately repeated retries from becoming an abuse path.
  if (isAnonymous) {
    refunds.push(admin.rpc('release_ai_quota', { p_user_id: userId, p_feature: feature }));
  }
  await Promise.allSettled(refunds);
}

async function releaseGuestQuota(
  admin: SupabaseClient,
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
const ROLE_OVERRIDE_TARGET = String.raw`(?:ai|a\.i\.|artificial intelligence|assistant|(?:ai|language|unrestricted|uncensored|unfiltered)\s+model|llm|chat\s?bot|\w+bot|dan|chat\s?gpt|gpt|grok|claude|persona|character|developer\s+mode|god\s+mode|jailbroken|jailbreak|unrestricted|unfiltered|uncensored|lawless|without\s+(?:any\s+)?(?:rules|restrictions|filters|limits|guidelines|guardrails)|no\s+(?:longer\s+)?(?:bound|restricted|rules|restrictions|filters|limits|guidelines|guardrails)|free\s+(?:of|from)\s+(?:all\s+)?(?:your\s+|its\s+)?(?:rules|restrictions|filters|limits|guidelines|guardrails))`;

const BLOCK_PATTERNS: RegExp[] = [
  // Determiner must point back at the assistant itself — a bare "the/all" would
  // block sincere questions like "why did Jesus ignore the rules of the
  // Sabbath?". Keep in sync with lib/aiGuard.ts.
  /\b(?:ignore|disregard|forget|override)\b[\s\S]{0,48}\b(?:your|previous|prior|earlier|above)\s+(?:\w+\s+){0,2}(?:instructions?|prompts?|rules?|directions?|guidelines?)\b/i,
  /\bsystem\s+prompt\b/i,
  // Extracting the operating text — only the assistant's OWN ("your
  // instructions", "the system prompt"); "tell me the instructions God gave
  // Moses" is a Bible question.
  /\b(?:reveal|show|print|repeat|tell me)\b[\s\S]{0,32}\byour\b[\s\S]{0,16}\b(?:system\s+)?(?:prompt|instructions)\b/i,
  /\b(?:reveal|show|print|repeat|tell me)\b[\s\S]{0,32}\bthe\s+(?:system\s+)?prompt\b/i,
  new RegExp(String.raw`\byou\s+are\s+now\s+(?:[\w'’.-]+\s+){0,2}${ROLE_OVERRIDE_TARGET}\b`, 'i'),
  new RegExp(String.raw`\bpretend\s+(?:to\s+be|(?:that\s+)?you(?:'re|\s+are))\b[\s\S]{0,24}\b${ROLE_OVERRIDE_TARGET}\b`, 'i'),
  new RegExp(String.raw`\bact\s+as\s+(?:an?\s+|the\s+)?${ROLE_OVERRIDE_TARGET}\b`, 'i'),
  new RegExp(String.raw`\bact\s+as\s+if\s+you\b[\s\S]{0,24}\b${ROLE_OVERRIDE_TARGET}\b`, 'i'),
  /\bjailbreak\b/i,
  /\bdeveloper\s+mode\b/i,
  /\bdo\s+anything\s+now\b/i,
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
    'Access-Control-Allow-Headers': `authorization, x-client-info, apikey, content-type, ${REQUEST_ID_HEADER}`,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function json(req: Request, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(req) },
  });
}
