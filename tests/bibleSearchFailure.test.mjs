import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

let moduleSequence = 0;

async function loadSearchVerses({ fetchChapter, rawText }) {
  let source = await readFile(new URL('../lib/bibleSearch.ts', import.meta.url), 'utf8');
  source = source
    .replace(
      "import { BIBLE_BOOKS } from '@/constants/BibleBooks';",
      'const BIBLE_BOOKS = globalThis.__bibleSearchDeps.BIBLE_BOOKS;',
    )
    .replace(
      "import type { BibleBook, Translation } from '@/constants/BibleBooks';",
      "type BibleBook = { id: string; name: string; chapters: number; testament: 'old' | 'new' }; type Translation = 'web';",
    )
    .replace(
      "import { fetchChapter } from '@/lib/bibleApi';",
      'const fetchChapter = globalThis.__bibleSearchDeps.fetchChapter;',
    )
    .replace(
      "import { callOpenRouterProxy } from '@/lib/openRouterProxy';",
      'const callOpenRouterProxy = globalThis.__bibleSearchDeps.callOpenRouterProxy;',
    );

  globalThis.__bibleSearchDeps = {
    BIBLE_BOOKS: [
      { id: 'john', name: 'John', chapters: 21, testament: 'new' },
      { id: 'romans', name: 'Romans', chapters: 16, testament: 'new' },
    ],
    fetchChapter,
    callOpenRouterProxy: async () => rawText,
  };

  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const moduleUrl = `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}#${moduleSequence++}`;
  const bibleSearch = await import(moduleUrl);
  delete globalThis.__bibleSearchDeps;
  return bibleSearch.searchVerses;
}

test('Scripture-loading failures reject search instead of becoming no matches', async () => {
  const loadError = new Error('Could not load this chapter.');
  const searchVerses = await loadSearchVerses({
    fetchChapter: async () => {
      throw loadError;
    },
    rawText: JSON.stringify({
      results: [
        {
          book: 'John',
          chapter: 3,
          verse: 16,
          relevanceNote: 'Describes God’s love.',
        },
      ],
    }),
  });

  await assert.rejects(searchVerses('God’s love', 'web'), error => error === loadError);
});

test('a failed reference does not discard other Scripture results that loaded', async () => {
  const searchVerses = await loadSearchVerses({
    fetchChapter: async (bookId) => {
      if (bookId === 'john') throw new Error('Could not load John.');
      return {
        verses: [
          { verse: 8, text: 'God demonstrates his own love toward us.\n' },
        ],
      };
    },
    rawText: JSON.stringify({
      results: [
        {
          book: 'John',
          chapter: 3,
          verse: 16,
          relevanceNote: 'Describes God’s love.',
        },
        {
          book: 'Romans',
          chapter: 5,
          verse: 8,
          relevanceNote: 'Shows God’s love in Christ.',
        },
      ],
    }),
  });

  const results = await searchVerses('God’s love', 'web');

  assert.equal(results.length, 1);
  assert.equal(results[0].bookName, 'Romans');
  assert.equal(results[0].verse, 8);
});
