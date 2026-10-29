import * as Crypto from 'expo-crypto';

import { supabase } from '@/lib/supabase';
import { showAccountUpsell } from '@/lib/accountUpsell';
import { bumpGuestUsage, guestFeatureExhausted, markGuestExhausted, captureGuestUsageOwner, isCurrentGuestUsageOwner } from '@/lib/guestQuotaCache';
import { track } from '@/lib/analytics';

// The AI features a guest (anonymous session) may sample before being asked to
// create a free account. The client derives this only for instant UX; the edge
// function independently derives and enforces the real feature and limit from
// its server-owned operation contract.
export type AiFeature =
  | 'ask'
  | 'explanation'
  | 'journey'
  | 'journey_day'
  | 'extra'
  | 'search';

export type AiOperation =
  | 'bible_search'
  | 'bible_ask'
  | 'bible_ask_followup'
  | 'bible_ask_full'
  | 'bible_ask_followup_full'
  | 'bible_explain'
  | 'bible_explain_sections'
  | 'bible_devotional_explain'
  | 'bible_reflection_chat'
  | 'journey_reflect_question'
  | 'journey_reflect_close'
  | 'bible_passage_chat'
  | 'journey_generate'
  | 'journey_revise'
  | 'quick_prayer'
  | 'quick_devotional';

type ReaderProfilePayload = {
  name: string;
  reason: string;
  experience: string;
  needs: string[];
  customReason?: string;
  customNeed?: string;
};

export type ScriptureSourcePayload = {
  bookId: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  verseNumbers?: number[];
};

type PassagePayload = {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  relevanceNote: string;
};

export type AiOperationPayloads = {
  bible_search: { query: string };
  bible_ask: {
    question: string;
    translation: string;
    passages: PassagePayload[];
    experience?: string | null;
    readerName?: string | null;
  };
  bible_ask_followup: {
    originalQuestion: string;
    previousAnswer: string;
    followUpQuestion: string;
    translation: string;
    passages: PassagePayload[];
    experience?: string | null;
    readerName?: string | null;
  };
  // Ask in one trip: the server searches, looks the verses up, and answers.
  // Its content is JSON — {answer, passages} or {offTopic: true}.
  bible_ask_full: {
    question: string;
    translation: string;
    readerName?: string | null;
  };
  bible_ask_followup_full: {
    originalQuestion: string;
    previousAnswer: string;
    followUpQuestion: string;
    translation: string;
    passages: PassagePayload[];
    readerName?: string | null;
  };
  bible_explain: {
    kind: 'chapter' | 'verse';
    reference: string;
    passageText: string;
    translation: string;
    source?: ScriptureSourcePayload;
    readerName?: string | null;
  };
  bible_explain_sections: {
    kind: 'chapter' | 'verse';
    reference: string;
    passageText: string;
    translation: string;
    source?: ScriptureSourcePayload;
  };
  bible_devotional_explain: AiOperationPayloads['bible_explain'];
  bible_reflection_chat: {
    reference: string;
    passageText: string;
    translation: string;
    readerName?: string | null;
    stage: 'open' | 'continue' | 'close';
    exchanges: { question: string; answer: string }[];
    source?: ScriptureSourcePayload;
  };
  journey_reflect_question: {
    reference: string;
    passageText: string;
    translation: string;
    source?: ScriptureSourcePayload;
    theme?: string;
    explanation?: string;
  };
  journey_reflect_close: {
    reference: string;
    passageText: string;
    translation: string;
    question: string;
    answer: string;
    source?: ScriptureSourcePayload;
  };
  bible_passage_chat: {
    reference: string;
    passageText: string;
    translation: string;
    messages: { role: 'user' | 'assistant'; content: string }[];
    readerName?: string | null;
    source?: ScriptureSourcePayload;
  };
  journey_generate: {
    profile: ReaderProfilePayload;
    focus?: string;
    previousTitle?: string;
    translation: string;
  };
  journey_revise: {
    profile: ReaderProfilePayload;
    focus?: string;
    instruction: string;
    currentPlan: {
      title: string;
      subtitle: string;
      days: {
        theme: string;
        book: string;
        chapter: number;
        verseStart: number;
        verseEnd: number;
      }[];
    };
    translation: string;
  };
  quick_prayer: {
    heart: string;
    passageText?: string;
    source?: ScriptureSourcePayload;
    translation?: string;
  };
  quick_devotional: {
    verseText: string;
    reference: string;
    source?: ScriptureSourcePayload;
    translation?: string;
  };
};

const OPERATION_FEATURE: Record<AiOperation, AiFeature> = {
  bible_search: 'search',
  bible_ask: 'ask',
  bible_ask_followup: 'ask',
  bible_ask_full: 'ask',
  bible_ask_followup_full: 'ask',
  bible_explain: 'explanation',
  bible_explain_sections: 'explanation',
  bible_devotional_explain: 'journey_day',
  bible_reflection_chat: 'explanation',
  journey_reflect_question: 'journey_day',
  journey_reflect_close: 'journey_day',
  bible_passage_chat: 'ask',
  journey_generate: 'journey',
  journey_revise: 'journey',
  quick_prayer: 'extra',
  quick_devotional: 'extra',
};


// Thrown when a guest has used up the free taste of an AI feature. The global
// account-upsell prompt has already been shown by the time this is thrown, so
// call sites can treat it as a benign "stop here" signal (its message is a
// gentle fallback for any UI that surfaces thrown errors inline).
export class GuestLimitError extends Error {
  feature: string | null;
  // Message is intentionally EMPTY. The app-wide <AccountUpsellModal> (fired by
  // the proxy just before this throws) is the single, universal place a guest is
  // told they're out. Screens do `setError(e.message)`, so an empty message
  // means no duplicate inline text shows anywhere — the pop-up is the only surface.
  constructor(feature: string | null) {
    super('');
    this.name = 'GuestLimitError';
    this.feature = feature;
  }
}

function cleanOpenRouterText(content: string) {
  return content.replace(/^```(?:text)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
}

// Instant guard (synchronous, no network or session read): if a guest is already
// known to be out of this feature, pop the upsell and throw now — so the screen
// never shows a spinner waiting for the server to say no. Safe to call anywhere;
// the cache only holds data while an anonymous guest is the active user.
export function ensureGuestHasQuota(feature?: AiFeature): void {
  if (feature && guestFeatureExhausted(feature)) {
    showAccountUpsell(feature);
    throw new GuestLimitError(feature);
  }
}

// A network-level failure from supabase.functions.invoke — the request never got
// an HTTP response back. The most common cause on mobile is the in-flight request
// being cut off because the app was backgrounded mid-ask (iOS suspends JS and
// drops the socket), or a brief connectivity blip. It carries no Response to
// parse, so it surfaces as the raw SDK string "Failed to send a request to the
// Edge Function" — which we never want to show the reader.
function isTransientFetchError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  if ((error as { name?: unknown }).name === 'FunctionsFetchError') return true;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' && /failed to send a request|network request failed/i.test(message);
}

// A 401 from openrouter-chat means the access token it was handed is missing or
// no longer valid. Right after the app wakes from the background, the auto-refresh
// timer may not have caught up, so the stored token can be briefly stale. The
// function returns 403 for the guest limit and 429 for rate limiting, so a 401 is
// unambiguously an auth problem — safe to respond to by refreshing and retrying.
function isAuthError(error: unknown): boolean {
  const context = (error as { context?: unknown })?.context;
  const status = (context as { status?: unknown })?.status;
  return status === 401;
}

// Bound every proxy round-trip: React Native's fetch has no default deadline,
// so a connection that silently dies mid-request would otherwise leave the
// calling screen's spinner up forever.
// All validated/transformed operations can use 3 × 30s upstream attempts.
// Leave another 30s for Scripture resolution, auth, quota and transport.
const INVOKE_TIMEOUT_MS = 120_000;

// Development builds talk to a separate deployment of the same function, so a
// prompt or operation change can be tried in the simulator before the live
// function (the one every store build calls) changes. Release bundles always
// have __DEV__ false, so no shipped build can reach the dev copy.
const AI_FUNCTION = __DEV__ ? 'openrouter-chat-dev' : 'openrouter-chat';

async function invokeOpenRouter(args: {
  body: Record<string, unknown>;
  headers: Record<string, string>;
  timeoutMs: number;
}) {
  const { timeoutMs, ...invokeArgs } = args;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const result = await supabase.functions.invoke<{ content?: string; error?: string }>(
      AI_FUNCTION,
      { ...invokeArgs, signal: controller.signal },
    );
    // An aborted fetch surfaces as a FunctionsFetchError, indistinguishable from
    // a connectivity blip — the flag is what lets callers skip the pointless
    // transient retry and show an honest "took too long" message instead.
    return { ...result, timedOut: controller.signal.aborted };
  } finally {
    clearTimeout(timer);
  }
}

// Request ids of questions that have not been answered yet, so a manual retry
// of the same question (same account, operation and payload) re-sends the same
// id. Entries go when the question is answered or after RETRY_ID_TTL_MS.
const RETRY_ID_TTL_MS = 15 * 60_000;
const MAX_UNANSWERED_IDS = 20;
const unansweredRequestIds = new Map<string, { id: string; at: number }>();

function takeRetryRequestId(key: string): string {
  const now = Date.now();
  for (const [k, entry] of unansweredRequestIds) {
    if (now - entry.at > RETRY_ID_TTL_MS) unansweredRequestIds.delete(k);
  }
  const existing = unansweredRequestIds.get(key);
  if (existing) return existing.id;
  if (unansweredRequestIds.size >= MAX_UNANSWERED_IDS) {
    const oldest = unansweredRequestIds.keys().next().value;
    if (oldest !== undefined) unansweredRequestIds.delete(oldest);
  }
  const id = Crypto.randomUUID();
  unansweredRequestIds.set(key, { id, at: now });
  return id;
}

// True when the stored session's access token is expired or within a minute of
// it, so it's worth refreshing before spending a round-trip to have it rejected.
// `expires_at` is a UNIX timestamp in seconds.
function isSessionExpiring(session: { expires_at?: number | null } | null | undefined): boolean {
  const expiresAt = session?.expires_at;
  if (!expiresAt) return false;
  return expiresAt * 1000 - Date.now() < 60_000;
}

export async function callOpenRouterProxy<Operation extends AiOperation>(
  operation: Operation,
  payload: AiOperationPayloads[Operation],
  errorLabel: string,
  options: {
    // Whether a successful reply used up one of a guest's free tries. An
    // off-topic Ask is answered without one (the server hands the credit back).
    countsAsUse?: (content: string) => boolean;
  } = {},
): Promise<string> {
  const feature = OPERATION_FEATURE[operation];

  const { data: sessionData } = await supabase.auth.getSession();
  let session = sessionData.session;
  // Refresh a stale token before spending a round-trip on it: right after the app
  // returns to foreground the auto-refresh timer may not have run yet, leaving an
  // expired JWT in storage that the edge function rejects ("Invalid or expired
  // session"). A no-op when the token is still fresh.
  if (isSessionExpiring(session)) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    if (refreshed.session) session = refreshed.session;
  }
  const accessToken = session?.access_token;
  if (!accessToken) {
    track('ai_request_failed', { operation, reason: 'auth' });
    throw new Error(`${errorLabel}: Sign in to continue.`);
  }
  const isGuest = session?.user?.is_anonymous === true;
  const guestOwner = isGuest ? captureGuestUsageOwner(session?.user.id) : null;
  if (guestOwner) ensureGuestHasQuota(feature);

  // One id for this question, reused by every attempt below. A retry can only
  // be safe if the server can recognize it: without this, a request whose
  // response was lost in transit is charged and generated a second time — one
  // question eating two of a guest's three lifetime credits. The server claims
  // the id on the first attempt and answers a retry from that same attempt.
  // The reader's own "Try again" of the SAME question after a failure (a
  // 120s timeout the server finished anyway) reuses the id too, so it replays
  // the stored answer instead of buying a second one. Once a question has been
  // answered, asking it again gets a fresh id and a fresh answer.
  const retryKey = `${session?.user?.id ?? ''}|${operation}|${JSON.stringify(payload)}`;
  const requestId = takeRetryRequestId(retryKey);

  const buildArgs = (token: string) => ({
    body: { operation, payload },
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Selah-Request-Id': requestId,
    },
    timeoutMs: INVOKE_TIMEOUT_MS,
  });
  // Retry once on a transient network failure: by the time a backgrounded
  // request's promise rejects, the app is usually foregrounded again, so the
  // second attempt goes through. A short pause lets the connection re-establish.
  let result = await invokeOpenRouter(buildArgs(accessToken));
  if (result.error && !result.timedOut && isTransientFetchError(result.error)) {
    await new Promise(resolve => setTimeout(resolve, 400));
    result = await invokeOpenRouter(buildArgs(accessToken));
  }
  // Reactive backstop for an expired/invalid token the proactive refresh missed
  // (clock skew, or a token revoked mid-session): refresh and retry once with the
  // new token. This is exactly what the user's manual "Try again" did.
  if (result.error && !result.timedOut && isAuthError(result.error)) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    const freshToken = refreshed.session?.access_token;
    if (freshToken) {
      result = await invokeOpenRouter(buildArgs(freshToken));
    }
  }
  const { data, error } = result;
  if (!error && typeof data?.content === 'string' && data.content.trim()) unansweredRequestIds.delete(retryKey);
  if (error) {
    if (result.timedOut) {
      track('ai_request_failed', { operation, reason: 'timeout' });
      throw new Error('This took longer than expected. Please try again.');
    }
    // Connectivity failure — give a calm prompt to try again, not the SDK string.
    if (isTransientFetchError(error)) {
      track('ai_request_failed', { operation, reason: 'network' });
      throw new Error("Couldn't reach the server. Check your connection and try again.");
    }
    const info = await parseFunctionError(error);
    if (info.code === 'GUEST_LIMIT') {
      const limited = info.feature ?? feature ?? null;
      // Remember so the next attempt of this feature is blocked instantly.
      markGuestExhausted(limited, guestOwner);
      if (isCurrentGuestUsageOwner(guestOwner)) showAccountUpsell(limited);
      track('ai_request_failed', { operation, reason: 'guest_limit' });
      throw new GuestLimitError(limited);
    }
    track('ai_request_failed', { operation, reason: 'server' });
    throw new Error(`${errorLabel}: ${info.message}`);
  }

  const content = typeof data?.content === 'string' ? data.content.trim() : '';
  if (!content) {
    const message = typeof data?.error === 'string' ? data.error : 'No response returned - please try again';
    track('ai_request_failed', { operation, reason: 'empty' });
    throw new Error(`${errorLabel}: ${message}`);
  }

  // Count this successful guest call so the next over-limit attempt is instant.
  if (feature && isGuest && (options.countsAsUse?.(content) ?? true)) bumpGuestUsage(feature, guestOwner);

  return cleanOpenRouterText(content);
}

type FunctionErrorInfo = { message: string; code?: string; feature?: string | null };

async function parseFunctionError(error: unknown): Promise<FunctionErrorInfo> {
  const fallback = error instanceof Error ? error.message : 'Edge Function request failed';
  const context = (error as { context?: unknown })?.context;
  if (!context || typeof context !== 'object') return { message: fallback };

  const response = context as Response;
  const status = typeof response.status === 'number' ? response.status : null;

  try {
    const data = (await response.clone().json()) as { error?: unknown; code?: unknown; feature?: unknown };
    const code = typeof data.code === 'string' ? data.code : undefined;
    const feature = typeof data.feature === 'string' ? data.feature : null;
    if (typeof data.error === 'string' && data.error.trim()) {
      return { message: data.error, code, feature };
    }
    if (code) return { message: fallback, code, feature };
  } catch {
    // Fall through to text/status handling.
  }

  try {
    const text = await response.clone().text();
    if (text.trim()) return { message: text.trim() };
  } catch {
    // Fall through to generic handling.
  }

  if (status === 404) return { message: 'Edge Function openrouter-chat is not deployed.' };
  if (status === 401) return { message: 'Sign in again to continue.' };
  if (status === 500) return { message: 'Edge Function is missing OPENROUTER_API_KEY.' };
  return { message: fallback };
}
