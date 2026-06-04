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
  const { data, error } = await supabase.functions.invoke('openrouter-chat', { body });
  if (error) throw new Error(`${errorLabel}: ${error.message}`);

  const content = typeof data?.content === 'string' ? data.content.trim() : '';
  if (!content) {
    const message = typeof data?.error === 'string' ? data.error : 'No response returned - please try again';
    throw new Error(`${errorLabel}: ${message}`);
  }

  return cleanOpenRouterText(content);
}
