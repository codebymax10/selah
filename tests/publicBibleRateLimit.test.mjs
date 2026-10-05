import assert from 'node:assert/strict';
import test from 'node:test';

const chapter = (n) => ({ translation_id: 'web', verses: [{ book_name: 'John', chapter: n, verse: 1, text: `v${n}` }] });
const ok = (n) => new Response(JSON.stringify(chapter(n)), { status: 200 });

test('bible-api.com: prefetches stay inside a budget and a refused real read waits and retries once', async () => {
  const calls = [];
  let refuseNext = false;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (refuseNext) {
      refuseNext = false;
      return new Response('slow down', { status: 429, headers: { 'retry-after': '0.01' } });
    }
    return ok(Number(String(url).match(/\+(\d+)\?/)?.[1] ?? 1));
  };
  const { fetchChapter } = await import('../lib/bibleApi.ts');

  // A journey warming 12 days at once: only part of the window goes to guesses.
  const results = await Promise.allSettled(
    Array.from({ length: 12 }, (_, i) => fetchChapter('acts', i + 1, 'web', { prefetch: true })),
  );
  const fetched = results.filter(r => r.status === 'fulfilled').length;
  assert.ok(fetched <= 7, `prefetches used ${fetched} of the window`);
  assert.ok(results.some(r => r.status === 'rejected' && r.reason?.name === 'ChapterNotPrefetchedError'));

  // The reader's own chapter is refused once, then served.
  refuseNext = true;
  const before = calls.length;
  const data = await fetchChapter('acts', 20, 'web');
  assert.equal(data.verses[0].text, 'v20');
  assert.equal(calls.length - before, 2);

  // While the service is pushing back, guesses stand down entirely.
  refuseNext = true;
  await fetchChapter('acts', 21, 'web');
  await assert.rejects(fetchChapter('acts', 22, 'web', { prefetch: true }), { name: 'ChapterNotPrefetchedError' });
});
