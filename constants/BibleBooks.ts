export const BIBLE_TRANSLATIONS = [
  // The featured three (NLT, NIV, KJV) are served by api.bible through the
  // bible-chapter edge function (see lib/bibleApi.ts): they come with the
  // publisher's paragraph/heading/poetry structure, so the reader can offer its
  // paragraph layout. Everything under "Show more translations" comes from the
  // keyless, verse-only bible-api.com and reads verse-by-verse only.
  { label: 'NLT', value: 'nlt', name: 'New Living Translation', description: 'Recommended, warm everyday English', featured: true, structured: true },
  { label: 'NIV', value: 'niv', name: 'New International Version', description: 'The world’s most read modern Bible', featured: true, structured: true },
  { label: 'KJV', value: 'kjv', name: 'King James Version', description: 'The timeless classic, poetic and grand', featured: true, structured: true },
  { label: 'WEB', value: 'web', name: 'World English Bible', description: 'Clear modern English, always available', featured: false, structured: false },
  { label: 'ASV', value: 'asv', name: 'American Standard Version', description: 'Word for word precision for study', featured: false, structured: false },
  { label: 'WEBBE', value: 'webbe', name: 'World English Bible, British Edition', description: 'The WEB in British spelling', featured: false, structured: false },
  { label: 'BBE', value: 'bbe', name: 'Bible in Basic English', description: 'Very simple English, easy to follow', featured: false, structured: false },
  { label: 'Darby', value: 'darby', name: 'Darby Bible', description: 'A literal classic for close comparison', featured: false, structured: false },
  { label: 'DRA', value: 'dra', name: 'Douay-Rheims 1899 American Edition', description: 'The classic Catholic translation', featured: false, structured: false },
  { label: 'OEB-US', value: 'oeb-us', name: 'Open English Bible, US Edition', description: 'Modern open translation, US spelling', featured: false, structured: false },
  { label: 'OEB-CW', value: 'oeb-cw', name: 'Open English Bible, Commonwealth Edition', description: 'Modern open translation, British spelling', featured: false, structured: false },
] as const;

export type Translation = typeof BIBLE_TRANSLATIONS[number]['value'];

export type BibleBook = {
  id: string;
  name: string;
  chapters: number;
  testament: 'old' | 'new';
};

export function isTranslation(value: unknown): value is Translation {
  return BIBLE_TRANSLATIONS.some(t => t.value === value);
}

// Served by api.bible with paragraph structure (→ paragraph layout available).
export function isStructuredTranslation(value: Translation): boolean {
  return BIBLE_TRANSLATIONS.some(t => t.value === value && t.structured);
}

export function getVisibleTranslations<T extends (typeof BIBLE_TRANSLATIONS)[number]>(
  translations: readonly T[],
  showMore: boolean,
): readonly T[] {
  return showMore ? translations : translations.filter(t => t.featured);
}

export function hasHiddenTranslations<T extends (typeof BIBLE_TRANSLATIONS)[number]>(
  translations: readonly T[],
): boolean {
  return translations.some(t => !t.featured);
}

export const BIBLE_BOOKS: BibleBook[] = [
  { id: 'genesis',          name: 'Genesis',          chapters: 50,  testament: 'old' },
  { id: 'exodus',           name: 'Exodus',            chapters: 40,  testament: 'old' },
  { id: 'leviticus',        name: 'Leviticus',         chapters: 27,  testament: 'old' },
  { id: 'numbers',          name: 'Numbers',           chapters: 36,  testament: 'old' },
  { id: 'deuteronomy',      name: 'Deuteronomy',       chapters: 34,  testament: 'old' },
  { id: 'joshua',           name: 'Joshua',            chapters: 24,  testament: 'old' },
  { id: 'judges',           name: 'Judges',            chapters: 21,  testament: 'old' },
  { id: 'ruth',             name: 'Ruth',              chapters: 4,   testament: 'old' },
  { id: '1+samuel',         name: '1 Samuel',          chapters: 31,  testament: 'old' },
  { id: '2+samuel',         name: '2 Samuel',          chapters: 24,  testament: 'old' },
  { id: '1+kings',          name: '1 Kings',           chapters: 22,  testament: 'old' },
  { id: '2+kings',          name: '2 Kings',           chapters: 25,  testament: 'old' },
  { id: '1+chronicles',     name: '1 Chronicles',      chapters: 29,  testament: 'old' },
  { id: '2+chronicles',     name: '2 Chronicles',      chapters: 36,  testament: 'old' },
  { id: 'ezra',             name: 'Ezra',              chapters: 10,  testament: 'old' },
  { id: 'nehemiah',         name: 'Nehemiah',          chapters: 13,  testament: 'old' },
  { id: 'esther',           name: 'Esther',            chapters: 10,  testament: 'old' },
  { id: 'job',              name: 'Job',               chapters: 42,  testament: 'old' },
  { id: 'psalms',           name: 'Psalms',            chapters: 150, testament: 'old' },
  { id: 'proverbs',         name: 'Proverbs',          chapters: 31,  testament: 'old' },
  { id: 'ecclesiastes',     name: 'Ecclesiastes',      chapters: 12,  testament: 'old' },
  { id: 'song+of+solomon',  name: 'Song of Solomon',   chapters: 8,   testament: 'old' },
  { id: 'isaiah',           name: 'Isaiah',            chapters: 66,  testament: 'old' },
  { id: 'jeremiah',         name: 'Jeremiah',          chapters: 52,  testament: 'old' },
  { id: 'lamentations',     name: 'Lamentations',      chapters: 5,   testament: 'old' },
  { id: 'ezekiel',          name: 'Ezekiel',           chapters: 48,  testament: 'old' },
  { id: 'daniel',           name: 'Daniel',            chapters: 12,  testament: 'old' },
  { id: 'hosea',            name: 'Hosea',             chapters: 14,  testament: 'old' },
  { id: 'joel',             name: 'Joel',              chapters: 3,   testament: 'old' },
  { id: 'amos',             name: 'Amos',              chapters: 9,   testament: 'old' },
  { id: 'obadiah',          name: 'Obadiah',           chapters: 1,   testament: 'old' },
  { id: 'jonah',            name: 'Jonah',             chapters: 4,   testament: 'old' },
  { id: 'micah',            name: 'Micah',             chapters: 7,   testament: 'old' },
  { id: 'nahum',            name: 'Nahum',             chapters: 3,   testament: 'old' },
  { id: 'habakkuk',         name: 'Habakkuk',          chapters: 3,   testament: 'old' },
  { id: 'zephaniah',        name: 'Zephaniah',         chapters: 3,   testament: 'old' },
  { id: 'haggai',           name: 'Haggai',            chapters: 2,   testament: 'old' },
  { id: 'zechariah',        name: 'Zechariah',         chapters: 14,  testament: 'old' },
  { id: 'malachi',          name: 'Malachi',           chapters: 4,   testament: 'old' },
  { id: 'matthew',          name: 'Matthew',           chapters: 28,  testament: 'new' },
  { id: 'mark',             name: 'Mark',              chapters: 16,  testament: 'new' },
  { id: 'luke',             name: 'Luke',              chapters: 24,  testament: 'new' },
  { id: 'john',             name: 'John',              chapters: 21,  testament: 'new' },
  { id: 'acts',             name: 'Acts',              chapters: 28,  testament: 'new' },
  { id: 'romans',           name: 'Romans',            chapters: 16,  testament: 'new' },
  { id: '1+corinthians',    name: '1 Corinthians',     chapters: 16,  testament: 'new' },
  { id: '2+corinthians',    name: '2 Corinthians',     chapters: 13,  testament: 'new' },
  { id: 'galatians',        name: 'Galatians',         chapters: 6,   testament: 'new' },
  { id: 'ephesians',        name: 'Ephesians',         chapters: 6,   testament: 'new' },
  { id: 'philippians',      name: 'Philippians',       chapters: 4,   testament: 'new' },
  { id: 'colossians',       name: 'Colossians',        chapters: 4,   testament: 'new' },
  { id: '1+thessalonians',  name: '1 Thessalonians',   chapters: 5,   testament: 'new' },
  { id: '2+thessalonians',  name: '2 Thessalonians',   chapters: 3,   testament: 'new' },
  { id: '1+timothy',        name: '1 Timothy',         chapters: 6,   testament: 'new' },
  { id: '2+timothy',        name: '2 Timothy',         chapters: 4,   testament: 'new' },
  { id: 'titus',            name: 'Titus',             chapters: 3,   testament: 'new' },
  { id: 'philemon',         name: 'Philemon',          chapters: 1,   testament: 'new' },
  { id: 'hebrews',          name: 'Hebrews',           chapters: 13,  testament: 'new' },
  { id: 'james',            name: 'James',             chapters: 5,   testament: 'new' },
  { id: '1+peter',          name: '1 Peter',           chapters: 5,   testament: 'new' },
  { id: '2+peter',          name: '2 Peter',           chapters: 3,   testament: 'new' },
  { id: '1+john',           name: '1 John',            chapters: 5,   testament: 'new' },
  { id: '2+john',           name: '2 John',            chapters: 1,   testament: 'new' },
  { id: '3+john',           name: '3 John',            chapters: 1,   testament: 'new' },
  { id: 'jude',             name: 'Jude',              chapters: 1,   testament: 'new' },
  { id: 'revelation',       name: 'Revelation',        chapters: 22,  testament: 'new' },
];

export const OLD_TESTAMENT = BIBLE_BOOKS.filter(b => b.testament === 'old');
export const NEW_TESTAMENT = BIBLE_BOOKS.filter(b => b.testament === 'new');

/**
 * The chapter one step before/after `chapter` in canonical order, crossing
 * book boundaries (Malachi 4 → Matthew 1, Genesis 2 → Genesis 1). Null at the
 * very start (Genesis 1) or end (Revelation 22) of the Bible.
 */
export function adjacentChapter(
  bookId: string,
  chapter: number,
  delta: 1 | -1,
): { bookId: string; chapter: number } | null {
  const idx = BIBLE_BOOKS.findIndex(b => b.id === bookId);
  if (idx < 0) return null;
  const book = BIBLE_BOOKS[idx];
  const next = chapter + delta;
  if (next >= 1 && next <= book.chapters) return { bookId, chapter: next };
  const neighbour = BIBLE_BOOKS[idx + delta];
  if (!neighbour) return null;
  return { bookId: neighbour.id, chapter: delta > 0 ? 1 : neighbour.chapters };
}
