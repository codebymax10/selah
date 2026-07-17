import type { Translation } from '@/constants/BibleBooks';
import { callOpenRouterProxy, type ScriptureSourcePayload } from '@/lib/openRouterProxy';

// Turns a saved highlight into a short devotional the reader can sit with.
// Same proxy/model as the prayer + ask features.
export async function generateDevotional(
  verseText: string,
  reference: string,
  source: ScriptureSourcePayload,
  translation: Translation,
): Promise<string> {
  const trimmed = verseText.trim();
  if (!trimmed) throw new Error('No verse to reflect on');

  return callOpenRouterProxy(
    'quick_devotional',
    { verseText: trimmed, reference, source, translation },
    'Devotional request failed',
  );
}
