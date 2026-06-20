import { DEVOTIONAL_SYSTEM_PROMPT } from '@/lib/aiPrompts/devotionalPrompt';
import { callOpenRouterProxy } from '@/lib/openRouterProxy';

// Turns a saved highlight into a short devotional the reader can sit with.
// Same proxy/model as the prayer + ask features.
export async function generateDevotional(verseText: string, reference: string): Promise<string> {
  const trimmed = verseText.trim();
  if (!trimmed) throw new Error('No verse to reflect on');

  return callOpenRouterProxy(
    {
      model: 'google/gemini-3.1-flash-lite',
      max_tokens: 240,
      temperature: 0.5,
      messages: [
        { role: 'system', content: DEVOTIONAL_SYSTEM_PROMPT },
        { role: 'user', content: `Verse (${reference}): "${trimmed}"` },
      ],
    },
    'Devotional request failed',
    'extra',
  );
}
