// Curated feeling → scripture map for the Home "bring it to scripture" card.
//
// The matching is intentionally NOT a live AI call. For a fixed set of chips,
// hand-picked passages are instant, reliable, work offline, and never spend the
// guest AI quota on a tap. That IS the "invisible AI" the card is after: the
// reader taps a feeling and scripture that fits simply appears — no chatbot, no
// latency, no list to wade through. The only model call in the whole flow is the
// optional "Pray with this", which reuses the existing quick-prayer engine.
//
// Each feeling leads with one passage; any extras power "Show another" so a
// reader can get a different verse without ever seeing a feed. The `context`
// line is the quiet why beneath the verse — plain, no jargon, no sermon.
//
// bookId values match constants/BibleBooks.ts (e.g. '1+corinthians'); verseText
// is KJV to match the app's default translation.

export type FeelingPassage = {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
  verseText: string;
  context: string;
};

export type Feeling = {
  id: string;
  label: string;
  passages: FeelingPassage[]; // [0] leads; the rest are "Show another"
};

// Shown first — what beginners most often actually bring.
export const CORE_FEELINGS: Feeling[] = [
  {
    id: 'anxious',
    label: 'Anxious',
    passages: [
      {
        bookId: 'deuteronomy', bookName: 'Deuteronomy', chapter: 31, verse: 8,
        verseText: 'And the LORD, he it is that doth go before thee; he will be with thee, he will not fail thee, neither forsake thee: fear not, neither be dismayed.',
        context: 'When you’re anxious, this is God telling Israel he goes ahead of them — you don’t walk into it first, or alone.',
      },
      {
        bookId: 'philippians', bookName: 'Philippians', chapter: 4, verse: 6, verseEnd: 7,
        verseText: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God. And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.',
        context: 'Anxiety gets somewhere to go here — handed over in prayer, traded for a peace that doesn’t have to make sense first.',
      },
    ],
  },
  {
    id: 'afraid',
    label: 'Afraid',
    passages: [
      {
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 41, verse: 10,
        verseText: 'Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.',
        context: 'A direct answer to fear — not “be brave,” but “I am with you,” from the God who holds you up.',
      },
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 56, verse: 3,
        verseText: 'What time I am afraid, I will trust in thee.',
        context: 'Short and honest: fear and trust can share the same breath.',
      },
    ],
  },
  {
    id: 'weary',
    label: 'Weary',
    passages: [
      {
        bookId: 'matthew', bookName: 'Matthew', chapter: 11, verse: 28, verseEnd: 29,
        verseText: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest. Take my yoke upon you, and learn of me; for I am meek and lowly in heart: and ye shall find rest unto your souls.',
        context: 'Jesus speaks straight to the tired — rest is offered, not earned.',
      },
      {
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 40, verse: 31,
        verseText: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.',
        context: 'For when you’re running on empty — strength that gets renewed, not just spent.',
      },
    ],
  },
  {
    id: 'discouraged',
    label: 'Discouraged',
    passages: [
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 34, verse: 18,
        verseText: 'The LORD is nigh unto them that are of a broken heart; and saveth such as be of a contrite spirit.',
        context: 'When you’re low, this says God draws closest — not furthest — to a crushed spirit.',
      },
      {
        bookId: 'joshua', bookName: 'Joshua', chapter: 1, verse: 9,
        verseText: 'Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.',
        context: 'A word for the discouraged: courage, grounded in a God who goes wherever you go.',
      },
    ],
  },
  {
    id: 'lonely',
    label: 'Lonely',
    passages: [
      {
        bookId: 'hebrews', bookName: 'Hebrews', chapter: 13, verse: 5,
        verseText: 'Let your conversation be without covetousness; and be content with such things as ye have: for he hath said, I will never leave thee, nor forsake thee.',
        context: 'Loneliness meets a promise here — a presence that doesn’t walk out.',
      },
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 139, verse: 9, verseEnd: 10,
        verseText: 'If I take the wings of the morning, and dwell in the uttermost parts of the sea; Even there shall thy hand lead me, and thy right hand shall hold me.',
        context: 'There’s nowhere you can go that God isn’t already — even there, a hand that holds you.',
      },
    ],
  },
  {
    id: 'tempted',
    label: 'Tempted',
    passages: [
      {
        bookId: '1+corinthians', bookName: '1 Corinthians', chapter: 10, verse: 13,
        verseText: 'There hath no temptation taken you but such as is common to man: but God is faithful, who will not suffer you to be tempted above that ye are able; but will with the temptation also make a way to escape, that ye may be able to bear it.',
        context: 'When you’re pulled, this names a way out — you’re not trapped, and you’re not the only one.',
      },
      {
        bookId: 'hebrews', bookName: 'Hebrews', chapter: 4, verse: 15, verseEnd: 16,
        verseText: 'For we have not an high priest which cannot be touched with the feeling of our infirmities; but was in all points tempted like as we are, yet without sin. Let us therefore come boldly unto the throne of grace, that we may obtain mercy, and find grace to help in time of need.',
        context: 'Jesus knows the pull himself — so you can come for help without shame.',
      },
    ],
  },
  {
    id: 'grateful',
    label: 'Grateful',
    passages: [
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 103, verse: 1, verseEnd: 2,
        verseText: 'Bless the LORD, O my soul: and all that is within me, bless his holy name. Bless the LORD, O my soul, and forget not all his benefits.',
        context: 'Gratitude has somewhere to land — a psalm that names God’s kindnesses one by one.',
      },
      {
        bookId: 'james', bookName: 'James', chapter: 1, verse: 17,
        verseText: 'Every good gift and every perfect gift is from above, and cometh down from the Father of lights, with whom is no variableness, neither shadow of turning.',
        context: 'Names the source behind the good you’re thankful for — a Father who doesn’t change.',
      },
    ],
  },
  {
    id: 'angry',
    label: 'Angry',
    passages: [
      {
        bookId: 'ephesians', bookName: 'Ephesians', chapter: 4, verse: 26,
        verseText: 'Be ye angry, and sin not: let not the sun go down upon your wrath.',
        context: 'Anger itself isn’t the sin here — it’s what you do with it. Don’t let it set up camp.',
      },
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 4, verse: 4,
        verseText: 'Stand in awe, and sin not: commune with your own heart upon your bed, and be still.',
        context: 'A way through anger: get quiet, sit with your own heart, let it settle before God.',
      },
    ],
  },
];

// Revealed when the reader taps "Something else" — more taps, never a text box.
export const MORE_FEELINGS: Feeling[] = [
  {
    id: 'overwhelmed',
    label: 'Overwhelmed',
    passages: [
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 61, verse: 2,
        verseText: 'From the end of the earth will I cry unto thee, when my heart is overwhelmed: lead me to the rock that is higher than I.',
        context: 'When it’s all too much — a cry for higher ground, from someone who felt it too.',
      },
    ],
  },
  {
    id: 'guilty',
    label: 'Guilty',
    passages: [
      {
        bookId: '1+john', bookName: '1 John', chapter: 1, verse: 9,
        verseText: 'If we confess our sins, he is faithful and just to forgive us our sins, and to cleanse us from all unrighteousness.',
        context: 'Guilt meets a clean slate here — confession, then forgiveness, no groveling required.',
      },
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 103, verse: 12,
        verseText: 'As far as the east is from the west, so far hath he removed our transgressions from us.',
        context: 'How far the guilt is carried off — as far as the east runs from the west.',
      },
    ],
  },
  {
    id: 'doubting',
    label: 'Doubting',
    passages: [
      {
        bookId: 'mark', bookName: 'Mark', chapter: 9, verse: 24,
        verseText: 'Lord, I believe; help thou mine unbelief.',
        context: 'An honest prayer for the doubting — faith and doubt in one sentence, and Jesus answered it.',
      },
    ],
  },
  {
    id: 'grieving',
    label: 'Grieving',
    passages: [
      {
        bookId: 'matthew', bookName: 'Matthew', chapter: 5, verse: 4,
        verseText: 'Blessed are they that mourn: for they shall be comforted.',
        context: 'Grief isn’t rushed here — those who mourn are promised comfort, not a timeline.',
      },
      {
        bookId: 'revelation', bookName: 'Revelation', chapter: 21, verse: 4,
        verseText: 'And God shall wipe away all tears from their eyes; and there shall be no more death, neither sorrow, nor crying, neither shall there be any more pain: for the former things are passed away.',
        context: 'A glimpse of where the tears go — wiped away, sorrow ended, for good.',
      },
    ],
  },
  {
    id: 'restless',
    label: 'Restless',
    passages: [
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 46, verse: 10,
        verseText: 'Be still, and know that I am God: I will be exalted among the heathen, I will be exalted in the earth.',
        context: 'For a racing mind — permission to stop striving and simply know.',
      },
    ],
  },
  {
    id: 'hopeless',
    label: 'Hopeless',
    passages: [
      {
        bookId: 'jeremiah', bookName: 'Jeremiah', chapter: 29, verse: 11,
        verseText: 'For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.',
        context: 'When the road ahead looks blank — God claims a plan over it, toward peace and a future.',
      },
      {
        bookId: 'lamentations', bookName: 'Lamentations', chapter: 3, verse: 22, verseEnd: 23,
        verseText: 'It is of the LORD’s mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness.',
        context: 'Hope you can wake up to — mercies that reset with the morning.',
      },
    ],
  },
];
