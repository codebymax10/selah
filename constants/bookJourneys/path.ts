// The reading path: the one road every reader travels, a chapter a day,
// instead of a shelf of plans to choose from. The road is "The Secret Gets
// Out": Mark, then Acts, then Philippians. The brief for writing it (the
// storyline, why each stop is where it is, quiz rules, notes per passage) is
// in ROAD.md next to this file; keep the two in step.
//
// A section is a book, a chapter a day. Between chapters, special
// stops keep the road interesting:
// - quiz: a 90-second game on what was just read, played right after the
//   chapter, never failed (see ROAD.md for each one's mechanic)
// - detour: one connected reading from elsewhere in the Bible, placed the day
//   after the passage that points to it
// The end of every section is a milestone.
//
// `starterKey` links a section to its book journey in StarterJourneys; null
// means the guide for that book isn't written yet and the road shows it as
// coming up.

export type PathSpecial =
  | { kind: 'quiz'; afterChapter: number; covers: string; title: string }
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
  specials: PathSpecial[];
  /** The milestone's line once the section is finished. */
  milestone: string;
  /** The milestone's line before then. */
  goal: string;
  /** The letter set in the milestone's seal. */
  initial: string;
  /** What one stop is, for counts ("3 of 7 days"). Books read chapters; a
   *  short or custom plan drawn as a road reads days. Defaults to chapter. */
  noun?: 'chapter' | 'day';
  /** Extra reading days where the book's journey splits chapters into short
   *  days (Mark 1 is four days and Mark 2 to 6 two each, so eight extra). */
  splitDays?: number;
  /** The book's parts (ROAD.md), each ending on a chapter: finishing one is a
   *  small milestone on the seal. The last part ends with the book itself. */
  parts?: { title: string; lastChapter: number }[];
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
    specials: [
      { kind: 'quiz', afterChapter: 1, covers: 'Mark 1', title: 'Snapshot' },
      { kind: 'detour', afterChapter: 4, ref: 'Jonah 1–2', title: 'The other sleeper in a storm' },
      { kind: 'quiz', afterChapter: 6, covers: 'Mark 1–6', title: 'Power match' },
      { kind: 'quiz', afterChapter: 8, covers: 'Mark 1–8', title: 'Rumor mill' },
      { kind: 'detour', afterChapter: 9, ref: '1 Kings 19', title: 'Elijah’s worst day' },
      { kind: 'detour', afterChapter: 11, ref: 'Matthew 6', title: 'The prayer he taught them' },
      { kind: 'quiz', afterChapter: 12, covers: 'Mark 11–12', title: 'Find the third door' },
      { kind: 'detour', afterChapter: 13, ref: 'Exodus 12', title: 'The night of the lamb' },
      { kind: 'detour', afterChapter: 15, ref: 'Psalm 22', title: 'Saturday' },
    ],
    parts: [
      { title: 'Who Is This Man?', lastChapter: 4 },
      { title: 'More Than They Bargained For', lastChapter: 8 },
      { title: 'The Way Down', lastChapter: 10 },
      { title: 'The City', lastChapter: 13 },
      { title: 'Three Days', lastChapter: 16 },
    ],
    splitDays: 8,
    milestone: 'You read Mark',
    goal: 'Finish Mark',
    initial: 'M',
  },
  {
    key: 'acts',
    starterKey: 'book-acts',
    bookName: 'Acts',
    title: 'The Book of Acts',
    subtitle: 'His scared friends carry the story all the way to Rome',
    firstChapter: 1,
    lastChapter: 28,
    specials: [
      { kind: 'quiz', afterChapter: 5, covers: 'Mark and Acts 1–5', title: 'Old Peter or new Peter?' },
      { kind: 'detour', afterChapter: 8, ref: 'Isaiah 53', title: 'What the traveler was reading' },
      { kind: 'quiz', afterChapter: 12, covers: 'Acts 6–12', title: 'Group chat' },
      { kind: 'detour', afterChapter: 17, ref: 'Genesis 1', title: 'Where Paul began' },
      { kind: 'quiz', afterChapter: 20, covers: 'Acts 13–20', title: 'Postcards' },
      { kind: 'detour', afterChapter: 22, ref: '1 Timothy 1', title: 'The worst of them all' },
      { kind: 'quiz', afterChapter: 26, covers: 'Acts 21–26', title: 'Courtroom' },
      { kind: 'detour', afterChapter: 27, ref: 'Romans 8', title: 'A letter waiting in Rome' },
    ],
    parts: [
      { title: 'Fire', lastChapter: 5 },
      { title: 'Scattered', lastChapter: 9 },
      { title: 'Doors Open', lastChapter: 12 },
      { title: 'Across the Sea', lastChapter: 16 },
      { title: 'City to City', lastChapter: 20 },
      { title: 'On Trial', lastChapter: 26 },
      { title: 'Storm and Rome', lastChapter: 28 },
    ],
    milestone: 'You read Acts',
    goal: 'Finish Acts',
    initial: 'A',
  },
  {
    key: 'philippians',
    starterKey: 'book-philippians',
    bookName: 'Philippians',
    title: 'Philippians',
    subtitle: 'A letter from prison, and the secret of joy',
    firstChapter: 1,
    lastChapter: 4,
    specials: [],
    milestone: 'Journey complete',
    goal: 'Finish the journey',
    initial: 'P',
  },
];

/** Reading days on the whole road: a chapter a day (Mark 1 to 6 split into
 *  short days), plus a day per detour (quizzes are played inside a chapter's day). */
export const READING_PATH_DAYS = READING_PATH.reduce(
  (n, sec) => n + (sec.lastChapter - sec.firstChapter + 1) + (sec.splitDays ?? 0) + sec.specials.filter(sp => sp.kind === 'detour').length,
  0,
);

/** The whole road as one plan: the flagship card in the plans list. The name
 *  says plainly what it is; "The Secret Gets Out" (ROAD.md) is the story
 *  thread inside it, not a name a new reader would understand. */
const PLAN_TITLE_LINES = ['The Story of Jesus', `in ${READING_PATH_DAYS} Days`] as const;
export const READING_PATH_PLAN = {
  title: PLAN_TITLE_LINES.join(' '),
  /** The big card's two lines, so "57 Days" never wraps onto a line alone. */
  cardTitle: PLAN_TITLE_LINES.join('\n'),
  subtitle: 'Mark, Acts and Philippians, a chapter a day: Jesus’ life, how his friends carried his story to Rome, and the secret of joy.',
};
