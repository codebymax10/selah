// The reading path: one road through whole books, a chapter a day, instead of
// a shelf of plans to choose from. Each section is a book (Acts is split into
// a Peter half and a Paul half with a short letter between them, so the long
// book never feels endless). A section is broken into short parts, and every
// few chapters a special stop keeps the road interesting:
// - quiz: three quick questions on what was just read
// - detour: a short connected reading from elsewhere in the Bible
// The end of every section is a milestone.
//
// `starterKey` links a section to its book journey in StarterJourneys; null
// means the guide for that book isn't written yet and the road shows it as
// coming up.

export type PathSpecial =
  | { kind: 'quiz'; afterChapter: number; covers: string }
  | { kind: 'detour'; afterChapter: number; ref: string; title: string };

export type PathSection = {
  key: string;
  starterKey: string | null;
  /** Short book name for stop captions: "Mark 3". */
  bookName: string;
  title: string;
  subtitle: string;
  firstChapter: number;
  lastChapter: number;
  /** Where each part begins; the first part starts at firstChapter. */
  parts: { fromChapter: number; title: string }[];
  specials: PathSpecial[];
  /** The milestone's line once the section is finished. */
  milestone: string;
  /** The milestone's line before then. */
  goal: string;
  /** The letter set in the milestone's seal. */
  initial: string;
};

export const READING_PATH: PathSection[] = [
  {
    key: 'mark',
    starterKey: 'book-mark',
    bookName: 'Mark',
    title: 'The Gospel of Mark',
    subtitle: 'The whole story of Jesus, start to finish',
    firstChapter: 1,
    lastChapter: 16,
    parts: [
      { fromChapter: 1, title: 'Who Is This Man?' },
      { fromChapter: 5, title: 'Who Do You Say I Am?' },
      { fromChapter: 9, title: 'The Road to Jerusalem' },
      { fromChapter: 13, title: 'The Cross and the Empty Tomb' },
    ],
    specials: [
      { kind: 'quiz', afterChapter: 4, covers: 'Mark 1–4' },
      { kind: 'detour', afterChapter: 8, ref: 'Isaiah 53', title: 'The servant who suffers' },
      { kind: 'quiz', afterChapter: 12, covers: 'Mark 5–12' },
      { kind: 'detour', afterChapter: 14, ref: 'Psalm 22', title: 'The cry from the cross' },
    ],
    milestone: 'You read Mark',
    goal: 'Finish Mark',
    initial: 'M',
  },
  {
    key: 'james',
    starterKey: null,
    bookName: 'James',
    title: 'The Letter of James',
    subtitle: 'Faith that shows up in everyday life',
    firstChapter: 1,
    lastChapter: 5,
    parts: [],
    specials: [],
    milestone: 'You read James',
    goal: 'Finish James',
    initial: 'J',
  },
  {
    key: 'acts-1',
    starterKey: null,
    bookName: 'Acts',
    title: 'Acts, Part One',
    subtitle: 'The church is born in Jerusalem',
    firstChapter: 1,
    lastChapter: 12,
    parts: [
      { fromChapter: 1, title: 'Wind and Fire' },
      { fromChapter: 6, title: 'Out from Jerusalem' },
      { fromChapter: 9, title: 'Saul Meets Jesus' },
    ],
    specials: [
      { kind: 'detour', afterChapter: 2, ref: 'Joel 2', title: 'The promise Peter quoted' },
      { kind: 'quiz', afterChapter: 8, covers: 'Acts 1–8' },
    ],
    milestone: 'Halfway through Acts',
    goal: 'Halfway through Acts',
    initial: 'A',
  },
  {
    key: 'philippians',
    starterKey: null,
    bookName: 'Philippians',
    title: 'Philippians',
    subtitle: 'Joy, written from a prison cell',
    firstChapter: 1,
    lastChapter: 4,
    parts: [],
    specials: [],
    milestone: 'You read Philippians',
    goal: 'Finish Philippians',
    initial: 'P',
  },
  {
    key: 'acts-2',
    starterKey: null,
    bookName: 'Acts',
    title: 'Acts, Part Two',
    subtitle: 'Paul carries the message all the way to Rome',
    firstChapter: 13,
    lastChapter: 28,
    parts: [
      { fromChapter: 13, title: 'The First Journey' },
      { fromChapter: 17, title: 'Athens and Ephesus' },
      { fromChapter: 21, title: 'Arrested' },
      { fromChapter: 25, title: 'Shipwreck and Rome' },
    ],
    specials: [
      { kind: 'quiz', afterChapter: 16, covers: 'Acts 9–16' },
      { kind: 'detour', afterChapter: 22, ref: 'Galatians 1', title: 'Paul tells his own story' },
      { kind: 'quiz', afterChapter: 24, covers: 'Acts 17–24' },
      { kind: 'detour', afterChapter: 26, ref: 'Psalm 107', title: 'Sailors in the storm' },
    ],
    milestone: 'You read Acts',
    goal: 'Finish Acts',
    initial: 'A',
  },
  {
    key: 'john',
    starterKey: null,
    bookName: 'John',
    title: 'The Gospel of John',
    subtitle: 'Who Jesus is, told by one of his closest friends',
    firstChapter: 1,
    lastChapter: 21,
    parts: [
      { fromChapter: 1, title: 'The Word Becomes Flesh' },
      { fromChapter: 5, title: 'Signs and Arguments' },
      { fromChapter: 9, title: 'The Good Shepherd' },
      { fromChapter: 13, title: 'The Last Night' },
      { fromChapter: 18, title: 'The Cross and the Garden' },
    ],
    specials: [
      { kind: 'detour', afterChapter: 1, ref: 'Genesis 1', title: 'In the beginning' },
      { kind: 'quiz', afterChapter: 6, covers: 'John 1–6' },
      { kind: 'detour', afterChapter: 10, ref: 'Ezekiel 34', title: 'God the shepherd' },
      { kind: 'quiz', afterChapter: 15, covers: 'John 7–15' },
    ],
    milestone: 'You read John',
    goal: 'Finish John',
    initial: 'J',
  },
];
