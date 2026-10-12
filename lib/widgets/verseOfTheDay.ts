// "Verse of the Day" for the iOS Verse widget: one of the Bible's best-loved
// verses, the same for every reader on a given day (like a printed daily
// calendar), walking the list so a verse comes back only after all the others.
// References only — the text is fetched in the reader's translation by
// syncWidgets, so it always reads in the Bible they chose.
//
// Pure — no React or native imports — so node's test runner can load it.
import { BIBLE_BOOKS } from '../../constants/BibleBooks.ts';

export type VotdRef = { bookId: string; chapter: number; verse: number };

// Mixed Old/New Testament so neighbouring days feel different. Single verses
// that read as a whole sentence on their own, mostly short enough to sit whole
// on a widget.
const POOL: [string, number, number][] = [
  ['jeremiah', 29, 11], ['john', 3, 16], ['psalms', 46, 10], ['philippians', 4, 13],
  ['proverbs', 3, 5], ['matthew', 11, 28], ['isaiah', 40, 31], ['romans', 8, 28],
  ['psalms', 23, 1], ['joshua', 1, 9], ['2+corinthians', 5, 17], ['lamentations', 3, 22],
  ['psalms', 119, 105], ['john', 14, 27], ['isaiah', 41, 10], ['galatians', 2, 20],
  ['psalms', 37, 4], ['matthew', 6, 33], ['zephaniah', 3, 17], ['romans', 12, 2],
  ['psalms', 27, 1], ['1+peter', 5, 7], ['deuteronomy', 31, 6], ['1+john', 1, 9],
  ['psalms', 34, 18], ['john', 16, 33], ['micah', 6, 8], ['hebrews', 11, 1],
  ['psalms', 139, 14], ['matthew', 5, 16], ['isaiah', 26, 3], ['romans', 15, 13],
  ['psalms', 121, 2], ['1+john', 4, 19], ['proverbs', 16, 3], ['colossians', 3, 23],
  ['psalms', 16, 11], ['john', 8, 12], ['nahum', 1, 7], ['philippians', 4, 6],
  ['psalms', 28, 7], ['2+timothy', 1, 7], ['isaiah', 43, 2], ['james', 1, 5],
  ['psalms', 62, 1], ['romans', 5, 8], ['exodus', 14, 14], ['hebrews', 13, 8],
  ['psalms', 30, 5], ['matthew', 28, 20], ['proverbs', 18, 10], ['1+corinthians', 13, 4],
  ['psalms', 55, 22], ['john', 15, 5], ['isaiah', 9, 6], ['ephesians', 2, 10],
  ['psalms', 91, 1], ['romans', 8, 1], ['ecclesiastes', 3, 1], ['2+corinthians', 12, 9],
  ['psalms', 118, 24], ['john', 10, 10], ['numbers', 6, 24], ['hebrews', 4, 16],
  ['psalms', 73, 26], ['1+thessalonians', 5, 16], ['isaiah', 55, 8], ['matthew', 6, 34],
];

export const VOTD_POOL: VotdRef[] = POOL.map(([bookId, chapter, verse]) => ({ bookId, chapter, verse }));

export function bookName(bookId: string): string {
  return BIBLE_BOOKS.find(b => b.id === bookId)?.name ?? bookId;
}

/** Days since 1970-01-01 for the LOCAL calendar day of `d`. */
function localDayNumber(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

/** The Verse of the Day for the local day of `d`. */
export function verseOfTheDay(d: Date): VotdRef {
  const n = VOTD_POOL.length;
  return VOTD_POOL[((localDayNumber(d) % n) + n) % n];
}
