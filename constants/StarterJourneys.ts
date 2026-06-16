import { BIBLE_BOOKS, type Translation } from '@/constants/BibleBooks';
import type { Journey, JourneyBasis, JourneyDay } from '@/lib/journey/types';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';

// A single pre-authored day. Mirrors the readable fields of JourneyDay; runtime
// fields (index/completed/explanation/reflection) are added at instantiation.
export type StarterDay = Pick<
  JourneyDay,
  'theme' | 'bookId' | 'bookName' | 'chapter' | 'verseStart' | 'verseEnd'
>;

// A curated, fixed plan. Identical for everyone, instant, offline. The custom
// (AI) path is the personalized one — see generateJourney.
export type StarterJourney = {
  /** Stable key used to instantiate and to track selection. */
  key: string;
  title: string;
  /** One calm sentence describing the arc (becomes Journey.subtitle). */
  subtitle: string;
  /** Short line shown on the grid card. */
  blurb: string;
  /** Ionicons name shown on the grid card. */
  icon: string;
  days: StarterDay[];
};

export const STARTER_JOURNEYS: StarterJourney[] = [
  {
    key: 'who-is-jesus',
    title: 'Who Is Jesus?',
    subtitle: 'Meet Jesus through the eyes of those who knew him.',
    blurb: 'Meet the central figure of the whole story.',
    icon: 'star-outline',
    days: [
      { theme: 'The Word became flesh', bookId: 'john', bookName: 'John', chapter: 1, verseStart: 1, verseEnd: 14 },
      { theme: 'Good news of great joy', bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 8, verseEnd: 20 },
      { theme: 'Come, follow me', bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 14, verseEnd: 20 },
      { theme: 'The life he calls blessed', bookId: 'matthew', bookName: 'Matthew', chapter: 5, verseStart: 1, verseEnd: 12 },
      { theme: 'Even the wind obeys him', bookId: 'mark', bookName: 'Mark', chapter: 4, verseStart: 35, verseEnd: 41 },
      { theme: 'He laid down his life', bookId: 'luke', bookName: 'Luke', chapter: 23, verseStart: 32, verseEnd: 46 },
      { theme: 'He is risen', bookId: 'john', bookName: 'John', chapter: 20, verseStart: 1, verseEnd: 18 },
    ],
  },
  {
    key: 'peace-in-anxiety',
    title: 'Finding Peace in Anxiety',
    subtitle: 'A gentle path from worry toward a settled heart.',
    blurb: 'Quiet for a worried, restless mind.',
    icon: 'leaf-outline',
    days: [
      { theme: 'Do not be anxious', bookId: 'philippians', bookName: 'Philippians', chapter: 4, verseStart: 4, verseEnd: 9 },
      { theme: 'Cast your cares on him', bookId: '1+peter', bookName: '1 Peter', chapter: 5, verseStart: 6, verseEnd: 11 },
      { theme: 'Come to me, you who are weary', bookId: 'matthew', bookName: 'Matthew', chapter: 11, verseStart: 28, verseEnd: 30 },
      { theme: 'The Lord is my shepherd', bookId: 'psalms', bookName: 'Psalms', chapter: 23, verseStart: 1, verseEnd: 6 },
      { theme: 'Be still and know', bookId: 'psalms', bookName: 'Psalms', chapter: 46, verseStart: 1, verseEnd: 11 },
      { theme: 'Consider the lilies', bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 25, verseEnd: 34 },
      { theme: 'Peace I leave with you', bookId: 'john', bookName: 'John', chapter: 14, verseStart: 25, verseEnd: 27 },
    ],
  },
  {
    key: 'hope-when-hard',
    title: 'Hope When Life Is Hard',
    subtitle: 'Comfort and hope for seasons of pain.',
    blurb: 'For grief, loss, and heavy days.',
    icon: 'sunny-outline',
    days: [
      { theme: 'Near to the brokenhearted', bookId: 'psalms', bookName: 'Psalms', chapter: 34, verseStart: 15, verseEnd: 19 },
      { theme: 'Joy comes in the morning', bookId: 'psalms', bookName: 'Psalms', chapter: 30, verseStart: 4, verseEnd: 12 },
      { theme: 'I lift my eyes to the hills', bookId: 'psalms', bookName: 'Psalms', chapter: 121, verseStart: 1, verseEnd: 8 },
      { theme: 'Hope that does not disappoint', bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 1, verseEnd: 5 },
      { theme: 'Light, momentary affliction', bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 4, verseStart: 16, verseEnd: 18 },
      { theme: 'Nothing can separate us', bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 31, verseEnd: 39 },
      { theme: 'He will wipe every tear', bookId: 'revelation', bookName: 'Revelation', chapter: 21, verseStart: 1, verseEnd: 7 },
    ],
  },
  {
    key: 'learning-to-pray',
    title: 'Learning to Pray',
    subtitle: 'Simple steps into an honest life of prayer.',
    blurb: "Start talking to God — no formula needed.",
    icon: 'moon-outline',
    days: [
      { theme: 'Teach us to pray', bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 5, verseEnd: 15 },
      { theme: 'Ask, seek, knock', bookId: 'matthew', bookName: 'Matthew', chapter: 7, verseStart: 7, verseEnd: 11 },
      { theme: 'Pour out your heart', bookId: 'psalms', bookName: 'Psalms', chapter: 62, verseStart: 1, verseEnd: 8 },
      { theme: 'Pray without ceasing', bookId: '1+thessalonians', bookName: '1 Thessalonians', chapter: 5, verseStart: 16, verseEnd: 24 },
      { theme: 'When you lack words', bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 26, verseEnd: 28 },
      { theme: 'A prayer of trust', bookId: 'psalms', bookName: 'Psalms', chapter: 27, verseStart: 1, verseEnd: 8 },
      { theme: 'Prayer with thanksgiving', bookId: 'colossians', bookName: 'Colossians', chapter: 4, verseStart: 2, verseEnd: 6 },
    ],
  },
  {
    key: 'gods-love',
    title: "God's Love for You",
    subtitle: 'See how deeply and personally you are loved.',
    blurb: 'How God feels about you, in his words.',
    icon: 'heart-outline',
    days: [
      { theme: 'For God so loved the world', bookId: 'john', bookName: 'John', chapter: 3, verseStart: 16, verseEnd: 21 },
      { theme: 'Love beyond knowledge', bookId: 'ephesians', bookName: 'Ephesians', chapter: 3, verseStart: 14, verseEnd: 21 },
      { theme: 'While we were still sinners', bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 6, verseEnd: 11 },
      { theme: 'The Father runs to meet you', bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 11, verseEnd: 24 },
      { theme: 'Called children of God', bookId: '1+john', bookName: '1 John', chapter: 3, verseStart: 1, verseEnd: 3 },
      { theme: 'What love looks like', bookId: '1+corinthians', bookName: '1 Corinthians', chapter: 13, verseStart: 1, verseEnd: 13 },
      { theme: 'God is love', bookId: '1+john', bookName: '1 John', chapter: 4, verseStart: 9, verseEnd: 19 },
    ],
  },
  {
    key: 'start-at-beginning',
    title: 'Start at the Beginning',
    subtitle: 'The big story of the Bible, from creation to Christ.',
    blurb: "New here? Walk the whole arc.",
    icon: 'book-outline',
    days: [
      { theme: 'In the beginning, God', bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 1, verseEnd: 13 },
      { theme: 'Made in his image', bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 26, verseEnd: 31 },
      { theme: 'What went wrong', bookId: 'genesis', bookName: 'Genesis', chapter: 3, verseStart: 1, verseEnd: 13 },
      { theme: 'A promise to Abraham', bookId: 'genesis', bookName: 'Genesis', chapter: 12, verseStart: 1, verseEnd: 9 },
      { theme: 'The Lord rescues his people', bookId: 'exodus', bookName: 'Exodus', chapter: 14, verseStart: 13, verseEnd: 22 },
      { theme: 'A Savior promised', bookId: 'isaiah', bookName: 'Isaiah', chapter: 9, verseStart: 2, verseEnd: 7 },
      { theme: 'The Savior is born', bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 1, verseEnd: 14 },
    ],
  },
];

const DEFAULT_BASIS: JourneyBasis = { reason: 'understand', experience: 'new', needs: ['reading_path'] };

/**
 * Turn a starter template into a fresh runtime Journey. `profile` (always
 * present post-onboarding) supplies the basis so a future "next journey" can
 * build on it; falls back to a beginner default if absent.
 */
export function buildJourneyFromStarter(
  key: string,
  translation: Translation,
  profile: OnboardingProfile | null,
): Journey {
  const starter = STARTER_JOURNEYS.find(s => s.key === key);
  if (!starter) throw new Error(`Unknown starter journey: ${key}`);

  const now = Date.now();
  const days: JourneyDay[] = starter.days.map((d, index) => ({ ...d, index, completed: false }));
  const basis: JourneyBasis = profile
    ? { reason: profile.reason, experience: profile.experience, needs: profile.needs }
    : DEFAULT_BASIS;

  return {
    id: `journey-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: starter.title,
    subtitle: starter.subtitle,
    createdAt: now,
    days,
    translation,
    basis,
  };
}

// Dev-only integrity guard: runs at import time so a malformed starter is
// impossible to miss (the app red-screens with a precise message in dev).
if (__DEV__) {
  const seenKeys = new Set<string>();
  for (const s of STARTER_JOURNEYS) {
    if (seenKeys.has(s.key)) throw new Error(`StarterJourneys: duplicate key "${s.key}".`);
    seenKeys.add(s.key);
    if (s.days.length < 5) {
      throw new Error(`StarterJourneys: "${s.key}" has only ${s.days.length} days (need >= 5).`);
    }
    for (const d of s.days) {
      const book = BIBLE_BOOKS.find(b => b.id === d.bookId);
      if (!book) throw new Error(`StarterJourneys: "${s.key}" has unknown bookId "${d.bookId}".`);
      if (book.name !== d.bookName) {
        throw new Error(`StarterJourneys: "${s.key}" bookName "${d.bookName}" != canonical "${book.name}".`);
      }
      if (d.chapter < 1 || d.chapter > book.chapters) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} has no chapter ${d.chapter}.`);
      }
      if (d.verseStart < 1) throw new Error(`StarterJourneys: "${s.key}" bad verseStart in ${d.bookName} ${d.chapter}.`);
      if (d.verseEnd != null && d.verseEnd < d.verseStart) {
        throw new Error(`StarterJourneys: "${s.key}" verseEnd < verseStart in ${d.bookName} ${d.chapter}.`);
      }
    }
  }
}
