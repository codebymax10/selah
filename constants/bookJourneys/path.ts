// The reading path: the one road every reader travels, a chapter a day,
// instead of a shelf of plans to choose from. The road is "The Secret Gets
// Out": Mark, then Acts, then Philippians. The brief for writing it (the
// storyline, why each stop is where it is, quiz rules, notes per passage) is
// in ROAD.md next to this file; keep the two in step.
//
// A section is a book, broken into short parts. Between chapters, special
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
      { fromChapter: 5, title: 'More Than They Bargained For' },
      { fromChapter: 9, title: 'The Way Down' },
      { fromChapter: 11, title: 'The City' },
      { fromChapter: 14, title: 'Three Days' },
    ],
    specials: [
      { kind: 'quiz', afterChapter: 2, covers: 'Mark 1–2', title: 'Snapshot' },
      { kind: 'detour', afterChapter: 4, ref: 'Jonah 1–2', title: 'The other sleeper in a storm' },
      { kind: 'quiz', afterChapter: 6, covers: 'Mark 1–6', title: 'Power match' },
      { kind: 'quiz', afterChapter: 8, covers: 'Mark 1–8', title: 'Rumor mill' },
      { kind: 'detour', afterChapter: 9, ref: '1 Kings 19', title: 'Elijah’s worst day' },
      { kind: 'detour', afterChapter: 11, ref: 'Matthew 6', title: 'The prayer he taught them' },
      { kind: 'quiz', afterChapter: 12, covers: 'Mark 11–12', title: 'Find the third door' },
      { kind: 'detour', afterChapter: 13, ref: 'Exodus 12', title: 'The night of the lamb' },
      { kind: 'detour', afterChapter: 15, ref: 'Psalm 22', title: 'Saturday' },
    ],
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
    parts: [
      { fromChapter: 1, title: 'Fire' },
      { fromChapter: 6, title: 'Scattered' },
      { fromChapter: 10, title: 'Doors Open' },
      { fromChapter: 13, title: 'Across the Sea' },
      { fromChapter: 17, title: 'City to City' },
      { fromChapter: 21, title: 'On Trial' },
      { fromChapter: 27, title: 'Storm and Rome' },
    ],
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
    parts: [],
    specials: [],
    milestone: 'Journey complete',
    goal: 'Finish the journey',
    initial: 'P',
  },
];
