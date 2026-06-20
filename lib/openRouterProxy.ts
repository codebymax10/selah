import { supabase } from '@/lib/supabase';
import { showAccountUpsell } from '@/lib/accountUpsell';
import { bumpGuestUsage, guestFeatureExhausted, markGuestExhausted } from '@/lib/guestQuotaCache';

type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type ChatCompletionBody = {
  model: string;
  max_tokens: number;
  temperature?: number;
  messages: ChatMessage[];
};

// The AI features a guest (anonymous session) may sample before being asked to
// create a free account. The label is forwarded to the edge function, which is
// the single source of truth for the per-feature limits — the client never
// enforces a count itself, it just reacts to a GUEST_LIMIT response.
export type AiFeature =
  | 'ask'
  | 'explanation'
  | 'journey'
  | 'journey_day'
  | 'extra'
  | 'search';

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

export async function callOpenRouterProxy(
  body: ChatCompletionBody,
  errorLabel: string,
  feature?: AiFeature,
): Promise<string> {
  // Fast path: out of quota → no round-trip, instant pop-up.
  ensureGuestHasQuota(feature);

  const { data: sessionData } = await supabase.auth.getSession();
  const session = sessionData.session;
  const accessToken = session?.access_token;
  if (!accessToken) {
    throw new Error(`${errorLabel}: Sign in to use AI features.`);
  }
  const isGuest = session?.user?.is_anonymous === true;

  const { data, error } = await supabase.functions.invoke('openrouter-chat', {
    body: feature ? { ...body, feature } : body,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (error) {
    const info = await parseFunctionError(error);
    if (info.code === 'GUEST_LIMIT') {
      const limited = info.feature ?? feature ?? null;
      // Remember so the next attempt of this feature is blocked instantly.
      markGuestExhausted(limited);
      showAccountUpsell(limited);
      throw new GuestLimitError(limited);
    }
    throw new Error(`${errorLabel}: ${info.message}`);
  }

  const content = typeof data?.content === 'string' ? data.content.trim() : '';
  if (!content) {
    const message = typeof data?.error === 'string' ? data.error : 'No response returned - please try again';
    throw new Error(`${errorLabel}: ${message}`);
  }

  // Count this successful guest call so the next over-limit attempt is instant.
  if (feature && isGuest) bumpGuestUsage(feature);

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
  if (status === 401) return { message: 'Sign in again to use AI features.' };
  if (status === 500) return { message: 'Edge Function is missing OPENROUTER_API_KEY.' };
  return { message: fallback };
}
