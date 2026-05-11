import { BIBLE_BOOKS } from '@/constants/BibleBooks';
import type { BibleBook, Translation } from '@/constants/BibleBooks';
import { fetchChapter } from '@/lib/bibleApi';

export type SearchResult = {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  relevanceNote: string;
};

type ClaudeRef = {
  book: string;
  chapter: number;
  verse: number;
  relevanceNote: string;
};

function normalise(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const BOOK_LOOKUP = new Map<string, BibleBook>();
for (const book of BIBLE_BOOKS) {
  BOOK_LOOKUP.set(normalise(book.name), book);
}
// Common alternate names
const ALTERNATES: [string, string][] = [
  ['songofsongs', 'song+of+solomon'],
  ['canticles', 'song+of+solomon'],
  ['revelations', 'revelation'],
  ['psalm', 'psalms'],
  ['1stsamuel', '1+samuel'],
  ['2ndsamuel', '2+samuel'],
  ['1stkings', '1+kings'],
  ['2ndkings', '2+kings'],
  ['1stchronicles', '1+chronicles'],
  ['2ndchronicles', '2+chronicles'],
  ['1stcorinthians', '1+corinthians'],
  ['2ndcorinthians', '2+corinthians'],
  ['1stthessalonians', '1+thessalonians'],
  ['2ndthessalonians', '2+thessalonians'],
  ['1sttimothy', '1+timothy'],
  ['2ndtimothy', '2+timothy'],
  ['1stpeter', '1+peter'],
  ['2ndpeter', '2+peter'],
  ['1stjohn', '1+john'],
  ['2ndjohn', '2+john'],
  ['3rdjohn', '3+john'],
];
for (const [alt, id] of ALTERNATES) {
  const book = BIBLE_BOOKS.find(b => b.id === id);
  if (book) BOOK_LOOKUP.set(alt, book);
}

function findBook(name: string): BibleBook | undefined {
  return BOOK_LOOKUP.get(normalise(name));
}

const SYSTEM_PROMPT = `You are a Bible scholar. Given a user query, find the 5 most relevant Bible verses that address the theme, concept, or situation — even if the query uses modern language the Bible doesn't use literally (e.g. "school anxiety" → verses about fear, trust, and God's peace).

Respond with ONLY valid JSON, no other text:
{
  "results": [
    {
      "book": "Philippians",
      "chapter": 4,
      "verse": 6,
      "relevanceNote": "Directly addresses anxiety — 'be anxious for nothing'"
    }
  ]
}

Rules:
- Use standard English book names (e.g. Genesis, 1 Samuel, Song of Solomon, Revelation)
- Return exactly 5 results ordered by relevance
- One sentence for relevanceNote
- No markdown, no text outside the JSON object`;

export async function searchVerses(
  query: string,
  translation: Translation,
): Promise<SearchResult[]> {
  const apiKey = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('No API key — add EXPO_PUBLIC_OPENROUTER_API_KEY to your .env file');

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      max_tokens: 600,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: query },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => res.statusText);
    throw new Error(`Search request failed (${res.status}): ${body}`);
  }

  const data = await res.json() as { choices: { message: { content: string } }[] };
  const rawText = data.choices?.[0]?.message?.content ?? '';

  let refs: ClaudeRef[];
  try {
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    const parsed = JSON.parse(cleaned) as { results: ClaudeRef[] };
    refs = parsed.results ?? [];
  } catch {
    throw new Error('Could not parse search results — please try again');
  }

  const results = await Promise.all(
    refs.map(async (ref): Promise<SearchResult | null> => {
      const book = findBook(ref.book);
      if (!book) return null;
      try {
        const chapterData = await fetchChapter(book.id, ref.chapter, translation);
        const verseData = chapterData.verses.find(v => v.verse === ref.verse);
        if (!verseData) return null;
        return {
          bookId: book.id,
          bookName: book.name,
          chapter: ref.chapter,
          verse: ref.verse,
          text: verseData.text.trim().replace(/\s*\n\s*/g, ' '),
          relevanceNote: ref.relevanceNote,
        };
      } catch {
        return null;
      }
    }),
  );

  const filtered = results.filter(Boolean) as SearchResult[];
  if (filtered.length === 0) throw new Error('No results found — try rephrasing your search');
  return filtered;
}
