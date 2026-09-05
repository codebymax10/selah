const TIME_GROUP_ORDER = ['TODAY', 'THIS WEEK', 'THIS MONTH', 'EARLIER'];

function timeGroup(timestamp: number, now: number): string {
  if (new Date(timestamp).toDateString() === new Date(now).toDateString()) return 'TODAY';
  const elapsed = now - timestamp;
  if (elapsed < 7 * 86400000) return 'THIS WEEK';
  if (elapsed < 30 * 86400000) return 'THIS MONTH';
  return 'EARLIER';
}

export function groupLibraryItemsByTime<T extends { savedAt: number }>(
  items: T[], order: 'oldest' | 'newest', now = Date.now(),
): { title: string; data: T[] }[] {
  const sorted = [...items].sort((a, b) => order === 'oldest' ? a.savedAt - b.savedAt : b.savedAt - a.savedAt);
  const groups: Record<string, T[]> = {};
  for (const item of sorted) {
    const group = timeGroup(item.savedAt, now);
    (groups[group] ??= []).push(item);
  }
  const titles = order === 'oldest' ? [...TIME_GROUP_ORDER].reverse() : TIME_GROUP_ORDER;
  return titles.filter(title => groups[title]?.length).map(title => ({ title, data: groups[title] }));
}
