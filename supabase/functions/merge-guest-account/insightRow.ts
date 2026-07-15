export type InsightMergeRow = Record<string, unknown>;

function stringValue(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function timestamp(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function isoDate(value: unknown): string {
  const ms = timestamp(value);
  return new Date(ms > 0 ? ms : Date.now()).toISOString();
}

/**
 * Converts a device-local saved insight into the cloud row used during a
 * guest-to-account merge. The transcript and source are part of the saved
 * item: omitting them turns a saved conversation into only its first answer
 * on the next account hydration.
 */
export function buildInsightMergeRow(
  item: InsightMergeRow,
  clientId: string,
  userId: string,
): InsightMergeRow {
  return {
    client_id: clientId,
    user_id: userId,
    question: stringValue(item.question, ''),
    answer: stringValue(item.answer, ''),
    passages: Array.isArray(item.passages) ? item.passages : [],
    translation: stringValue(item.translation, 'kjv'),
    source: item.source === 'ask' || item.source === 'explain' ? item.source : null,
    chat: Array.isArray(item.chat) ? item.chat : null,
    saved_at: isoDate(item.savedAt),
  };
}
