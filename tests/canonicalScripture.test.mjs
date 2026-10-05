import assert from 'node:assert/strict';
import test from 'node:test';

async function loadCanonicalScripture() {
  try {
    return await import('../supabase/functions/openrouter-chat/canonicalScripture.ts');
  } catch {
    return {};
  }
}

const chapters = new Map([
  ['web:1+peter:5', {
    verses: [
      { verse: 6, text: 'Humble yourselves therefore under the mighty hand of God.' },
      { verse: 7, text: 'Casting all your worries on him, because he cares for you.' },
      { verse: 8, text: 'Be sober and self-controlled. Be watchful.' },
    ],
  }],
  ['niv:matthew:17', {
    verses: [
      { verse: 20, text: 'If you have faith as small as a mustard seed.' },
      { verse: 22, text: 'The Son of Man is going to be delivered.' },
    ],
  }],
  ['web:john:3', {
    verses: [
      { verse: 16, text: 'For God so loved the world.' },
      { verse: 17, text: 'For God did not send his Son into the world to judge the world.' },
      { verse: 18, text: 'He who believes in him is not judged.' },
      { verse: 19, text: 'This is the judgment, that the light has come into the world.' },
    ],
  }],
]);

const fixtureLoader = async (bookId, chapter, translation) => {
  const value = chapters.get(`${translation}:${bookId}:${chapter}`);
  if (!value) throw new Error('fixture chapter not found');
  return value;
};

test('canonical resolution constructs the reference and text from loaded Scripture', async () => {
  const { resolveCanonicalPassage } = await loadCanonicalScripture();
  assert.equal(typeof resolveCanonicalPassage, 'function');

  const passage = await resolveCanonicalPassage(
    { bookId: '1+peter', chapter: 5, verseStart: 7, verseEnd: 7 },
    'web',
    fixtureLoader,
  );

  assert.equal(passage.reference, '1 Peter 5:7');
  assert.equal(passage.text, '7. Casting all your worries on him, because he cares for you.');
  assert.deepEqual(passage.verseNumbers, [7]);
});

test('canonical ranges allow a translation-specific missing internal verse', async () => {
  const { resolveCanonicalPassage } = await loadCanonicalScripture();
  assert.equal(typeof resolveCanonicalPassage, 'function');

  const passage = await resolveCanonicalPassage(
    { bookId: 'matthew', chapter: 17, verseStart: 20, verseEnd: 22 },
    'niv',
    fixtureLoader,
  );

  assert.equal(passage.reference, 'Matthew 17:20-22');
  assert.deepEqual(passage.verseNumbers, [20, 22]);
});

test('explicit noncontiguous verse selections remain exact', async () => {
  const { resolveCanonicalPassage } = await loadCanonicalScripture();
  assert.equal(typeof resolveCanonicalPassage, 'function');

  const passage = await resolveCanonicalPassage(
    { bookId: 'john', chapter: 3, verseNumbers: [16, 18, 19] },
    'web',
    fixtureLoader,
  );

  assert.equal(passage.reference, 'John 3:16, 18-19');
  assert.deepEqual(passage.verseNumbers, [16, 18, 19]);
  assert.doesNotMatch(passage.text, /^17\./m);
});

test('impossible endpoints and explicit verse numbers fail closed', async () => {
  const { resolveCanonicalPassage, ScriptureResolutionError } = await loadCanonicalScripture();
  assert.equal(typeof resolveCanonicalPassage, 'function');

  await assert.rejects(
    resolveCanonicalPassage(
      { bookId: '1+peter', chapter: 5, verseStart: 99, verseEnd: 99 },
      'web',
      fixtureLoader,
    ),
    ScriptureResolutionError,
  );
  await assert.rejects(
    resolveCanonicalPassage(
      { bookId: 'john', chapter: 3, verseNumbers: [16, 99] },
      'web',
      fixtureLoader,
    ),
    ScriptureResolutionError,
  );
});

test('legacy canonical references parse into structured coordinates', async () => {
  const { parseCanonicalReference } = await loadCanonicalScripture();
  assert.equal(typeof parseCanonicalReference, 'function');

  assert.deepEqual(parseCanonicalReference('John 3'), {
    bookId: 'john',
    chapter: 3,
  });
  assert.deepEqual(parseCanonicalReference('1 Peter 5:7'), {
    bookId: '1+peter',
    chapter: 5,
    verseStart: 7,
    verseEnd: 7,
  });
  assert.deepEqual(parseCanonicalReference('John 3:16, 18-19'), {
    bookId: 'john',
    chapter: 3,
    verseNumbers: [16, 18, 19],
  });
  assert.equal(parseCanonicalReference('1 Peter 56:3'), null);
  assert.equal(parseCanonicalReference('Hezekiah 3:1'), null);
});

test('chapter loads can be memoized within one AI request', async () => {
  const { memoizeChapterLoader } = await loadCanonicalScripture();
  assert.equal(typeof memoizeChapterLoader, 'function');
  let calls = 0;
  const memoized = memoizeChapterLoader(async (...args) => {
    calls += 1;
    return fixtureLoader(...args);
  });

  await Promise.all([
    memoized('john', 3, 'web'),
    memoized('john', 3, 'web'),
  ]);

  assert.equal(calls, 1);
});

test('the production loader retrieves public-domain chapters from bible-api', async () => {
  let requestedUrl = '';
  const { createChapterLoader } = await import(
    '../supabase/functions/openrouter-chat/chapterLoader.ts'
  ).catch(() => ({}));
  assert.equal(typeof createChapterLoader, 'function');
  const loader = createChapterLoader({
    supabaseUrl: 'https://project.supabase.co',
    anonKey: 'anon-key',
    authHeader: 'Bearer token',
    fetchImpl: async (url) => {
      requestedUrl = String(url);
      return new Response(JSON.stringify({
        verses: [{ verse: 7, text: 'Casting all your worries on him.' }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });

  const chapter = await loader('1+peter', 5, 'web');
  assert.match(requestedUrl, /bible-api\.com\/1\+peter\+5\?translation=web/);
  assert.equal(chapter.verses[0].verse, 7);
});

test('the production loader reads one-chapter books whole, not as verse 1', async () => {
  const requested = [];
  const { createChapterLoader } = await import(
    '../supabase/functions/openrouter-chat/chapterLoader.ts'
  ).catch(() => ({}));
  assert.equal(typeof createChapterLoader, 'function');
  const loader = createChapterLoader({
    supabaseUrl: 'https://project.supabase.co',
    anonKey: 'anon-key',
    authHeader: 'Bearer token',
    fetchImpl: async (url) => {
      requested.push(String(url));
      return new Response(JSON.stringify({
        verses: [{ book: 'Jude', verse: 24, text: 'Now to him who is able to keep them from stumbling.' }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });

  const chapter = await loader('jude', 1, 'web');
  await loader('2+john', 1, 'asv');
  assert.deepEqual(requested, [
    'https://bible-api.com/data/web/JUD/1',
    'https://bible-api.com/data/asv/2JN/1',
  ]);
  assert.equal(chapter.verses[0].verse, 24);
});

test('the production loader reuses the authenticated licensed chapter function', async () => {
  let requestInit;
  const { createChapterLoader } = await import(
    '../supabase/functions/openrouter-chat/chapterLoader.ts'
  ).catch(() => ({}));
  assert.equal(typeof createChapterLoader, 'function');
  const loader = createChapterLoader({
    supabaseUrl: 'https://project.supabase.co',
    anonKey: 'anon-key',
    authHeader: 'Bearer token',
    fetchImpl: async (_url, init) => {
      requestInit = init;
      return new Response(JSON.stringify({
        verses: [{ verse: 20, text: 'If you have faith.' }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });

  await loader('matthew', 17, 'niv');
  assert.equal(requestInit.headers.Authorization, 'Bearer token');
  assert.equal(requestInit.headers.apikey, 'anon-key');
  assert.deepEqual(JSON.parse(requestInit.body), {
    bookId: 'matthew',
    chapter: 17,
    translation: 'niv',
  });
});

test('the production loader rejects malformed provider data', async () => {
  const { createChapterLoader, ChapterLoadError } = await import(
    '../supabase/functions/openrouter-chat/chapterLoader.ts'
  ).catch(() => ({}));
  assert.equal(typeof createChapterLoader, 'function');
  const loader = createChapterLoader({
    supabaseUrl: 'https://project.supabase.co',
    anonKey: 'anon-key',
    authHeader: 'Bearer token',
    fetchImpl: async () => new Response(JSON.stringify({ verses: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  });

  await assert.rejects(loader('john', 3, 'web'), ChapterLoadError);
});
