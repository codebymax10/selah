import { supabase } from '@/lib/supabase';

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

function cleanOpenRouterText(content: string) {
  return content.replace(/^```(?:text)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
}

export async function callOpenRouterProxy(
  body: ChatCompletionBody,
  errorLabel: string,
): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error(`${errorLabel}: Sign in to use AI features.`);
  }

  const { data, error } = await supabase.functions.invoke('openrouter-chat', {
    body,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (error) throw new Error(`${errorLabel}: ${await functionErrorMessage(error)}`);

  const content = typeof data?.content === 'string' ? data.content.trim() : '';
  if (!content) {
    const message = typeof data?.error === 'string' ? data.error : 'No response returned - please try again';
    throw new Error(`${errorLabel}: ${message}`);
  }

  return cleanOpenRouterText(content);
}

async function functionErrorMessage(error: unknown): Promise<string> {
  const fallback = error instanceof Error ? error.message : 'Edge Function request failed';
  const context = (error as { context?: unknown })?.context;
  if (!context || typeof context !== 'object') return fallback;

  const response = context as Response;
  const status = typeof response.status === 'number' ? response.status : null;

  try {
    const data = await response.clone().json() as { error?: unknown };
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
  } catch {
    // Fall through to text/status handling.
  }

  try {
    const text = await response.clone().text();
    if (text.trim()) return text.trim();
  } catch {
    // Fall through to generic handling.
  }

  if (status === 404) return 'Edge Function openrouter-chat is not deployed.';
  if (status === 401) return 'Sign in again to use AI features.';
  if (status === 500) return 'Edge Function is missing OPENROUTER_API_KEY.';
  return fallback;
}
