// api.bible identifiers, owned entirely by this function — the app only ever
// speaks its own bookId ('genesis', '1+samuel', …) and translation ('niv').
//
// Pure data (no Deno imports) so the node test runner can import it.

// Bible IDs verified live against the project's api.bible key catalog.
export const API_BIBLE_IDS: Record<string, string> = {
  niv: '78a9f6124f344018-01', // New International Version 2011
  nlt: 'd6e14a625393b4da-01', // New Living Translation
  kjv: 'de4e12af7f28f599-01', // King James (Authorised) Version, Protestant canon
};

export type BookEntry = { osis: string; name: string; chapters: number };

// App bookId → OSIS code (api.bible chapter ids are `${osis}.${chapter}`),
// display name (for BibleVerse.book_name), and chapter count (input validation).
export const BOOKS: Record<string, BookEntry> = {
  'genesis':          { osis: 'GEN', name: 'Genesis',          chapters: 50 },
  'exodus':           { osis: 'EXO', name: 'Exodus',           chapters: 40 },
  'leviticus':        { osis: 'LEV', name: 'Leviticus',        chapters: 27 },
  'numbers':          { osis: 'NUM', name: 'Numbers',          chapters: 36 },
  'deuteronomy':      { osis: 'DEU', name: 'Deuteronomy',      chapters: 34 },
  'joshua':           { osis: 'JOS', name: 'Joshua',           chapters: 24 },
  'judges':           { osis: 'JDG', name: 'Judges',           chapters: 21 },
  'ruth':             { osis: 'RUT', name: 'Ruth',             chapters: 4 },
  '1+samuel':         { osis: '1SA', name: '1 Samuel',         chapters: 31 },
  '2+samuel':         { osis: '2SA', name: '2 Samuel',         chapters: 24 },
  '1+kings':          { osis: '1KI', name: '1 Kings',          chapters: 22 },
  '2+kings':          { osis: '2KI', name: '2 Kings',          chapters: 25 },
  '1+chronicles':     { osis: '1CH', name: '1 Chronicles',     chapters: 29 },
  '2+chronicles':     { osis: '2CH', name: '2 Chronicles',     chapters: 36 },
  'ezra':             { osis: 'EZR', name: 'Ezra',             chapters: 10 },
  'nehemiah':         { osis: 'NEH', name: 'Nehemiah',         chapters: 13 },
  'esther':           { osis: 'EST', name: 'Esther',           chapters: 10 },
  'job':              { osis: 'JOB', name: 'Job',              chapters: 42 },
  'psalms':           { osis: 'PSA', name: 'Psalms',           chapters: 150 },
  'proverbs':         { osis: 'PRO', name: 'Proverbs',         chapters: 31 },
  'ecclesiastes':     { osis: 'ECC', name: 'Ecclesiastes',     chapters: 12 },
  'song+of+solomon':  { osis: 'SNG', name: 'Song of Solomon',  chapters: 8 },
  'isaiah':           { osis: 'ISA', name: 'Isaiah',           chapters: 66 },
  'jeremiah':         { osis: 'JER', name: 'Jeremiah',         chapters: 52 },
  'lamentations':     { osis: 'LAM', name: 'Lamentations',     chapters: 5 },
  'ezekiel':          { osis: 'EZK', name: 'Ezekiel',          chapters: 48 },
  'daniel':           { osis: 'DAN', name: 'Daniel',           chapters: 12 },
  'hosea':            { osis: 'HOS', name: 'Hosea',            chapters: 14 },
  'joel':             { osis: 'JOL', name: 'Joel',             chapters: 3 },
  'amos':             { osis: 'AMO', name: 'Amos',             chapters: 9 },
  'obadiah':          { osis: 'OBA', name: 'Obadiah',          chapters: 1 },
  'jonah':            { osis: 'JON', name: 'Jonah',            chapters: 4 },
  'micah':            { osis: 'MIC', name: 'Micah',            chapters: 7 },
  'nahum':            { osis: 'NAM', name: 'Nahum',            chapters: 3 },
  'habakkuk':         { osis: 'HAB', name: 'Habakkuk',         chapters: 3 },
  'zephaniah':        { osis: 'ZEP', name: 'Zephaniah',        chapters: 3 },
  'haggai':           { osis: 'HAG', name: 'Haggai',           chapters: 2 },
  'zechariah':        { osis: 'ZEC', name: 'Zechariah',        chapters: 14 },
  'malachi':          { osis: 'MAL', name: 'Malachi',          chapters: 4 },
  'matthew':          { osis: 'MAT', name: 'Matthew',          chapters: 28 },
  'mark':             { osis: 'MRK', name: 'Mark',             chapters: 16 },
  'luke':             { osis: 'LUK', name: 'Luke',             chapters: 24 },
  'john':             { osis: 'JHN', name: 'John',             chapters: 21 },
  'acts':             { osis: 'ACT', name: 'Acts',             chapters: 28 },
  'romans':           { osis: 'ROM', name: 'Romans',           chapters: 16 },
  '1+corinthians':    { osis: '1CO', name: '1 Corinthians',    chapters: 16 },
  '2+corinthians':    { osis: '2CO', name: '2 Corinthians',    chapters: 13 },
  'galatians':        { osis: 'GAL', name: 'Galatians',        chapters: 6 },
  'ephesians':        { osis: 'EPH', name: 'Ephesians',        chapters: 6 },
  'philippians':      { osis: 'PHP', name: 'Philippians',      chapters: 4 },
  'colossians':       { osis: 'COL', name: 'Colossians',       chapters: 4 },
  '1+thessalonians':  { osis: '1TH', name: '1 Thessalonians',  chapters: 5 },
  '2+thessalonians':  { osis: '2TH', name: '2 Thessalonians',  chapters: 3 },
  '1+timothy':        { osis: '1TI', name: '1 Timothy',        chapters: 6 },
  '2+timothy':        { osis: '2TI', name: '2 Timothy',        chapters: 4 },
  'titus':            { osis: 'TIT', name: 'Titus',            chapters: 3 },
  'philemon':         { osis: 'PHM', name: 'Philemon',         chapters: 1 },
  'hebrews':          { osis: 'HEB', name: 'Hebrews',          chapters: 13 },
  'james':            { osis: 'JAS', name: 'James',            chapters: 5 },
  '1+peter':          { osis: '1PE', name: '1 Peter',          chapters: 5 },
  '2+peter':          { osis: '2PE', name: '2 Peter',          chapters: 3 },
  '1+john':           { osis: '1JN', name: '1 John',           chapters: 5 },
  '2+john':           { osis: '2JN', name: '2 John',           chapters: 1 },
  '3+john':           { osis: '3JN', name: '3 John',           chapters: 1 },
  'jude':             { osis: 'JUD', name: 'Jude',             chapters: 1 },
  'revelation':       { osis: 'REV', name: 'Revelation',       chapters: 22 },
};
