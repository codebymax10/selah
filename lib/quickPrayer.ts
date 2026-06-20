import { assertAiInputAllowed } from '@/lib/aiGuard';
import { QUICK_PRAYER_SYSTEM_PROMPT } from '@/lib/aiPrompts/prayerPrompt';
import { callOpenRouterProxy } from '@/lib/openRouterProxy';

// Turns whatever the reader typed on the Home card into a short prayer they
// can pray in the moment. Mirrors the askBibleQuestion call shape.
export async function generateQuickPrayer(heart: string): Promise<string> {
  const trimmed = heart.trim();
  if (!trimmed) throw new Error('Share what’s on your heart first');
  assertAiInputAllowed(trimmed);

  return callOpenRouterProxy(
    {
      model: 'google/gemini-3.1-flash-lite',
      max_tokens: 220,
      temperature: 0.6,
      messages: [
        { role: 'system', content: QUICK_PRAYER_SYSTEM_PROMPT },
        { role: 'user', content: `What's on their heart: ${trimmed}` },
      ],
    },
    'Prayer request failed',
    'extra',
  );
}
