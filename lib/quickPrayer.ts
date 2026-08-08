import { assertAiInputAllowed } from '@/lib/aiGuard';
import { callOpenRouterProxy, type ScriptureSourcePayload } from '@/lib/openRouterProxy';
import type { Translation } from '@/constants/BibleBooks';

// Turns whatever the reader typed on the Home card into a short prayer they
// can pray in the moment. Mirrors the askBibleQuestion call shape.
export async function generateQuickPrayer(
  heart: string,
  passageText?: string,
  source?: ScriptureSourcePayload,
  translation?: Translation,
): Promise<string> {
  const trimmed = heart.trim();
  if (!trimmed) throw new Error('Share what’s on your heart first');
  assertAiInputAllowed(trimmed);

  return callOpenRouterProxy(
    'quick_prayer',
    {
      heart: trimmed,
      passageText: passageText?.trim() || undefined,
      source,
      translation,
    },
    'Prayer request failed',
  );
}
