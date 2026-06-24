// Curated feeling → scripture map for the Home "bring it to scripture" card.
//
// The matching is intentionally NOT a live AI call. For a fixed set of chips,
// hand-picked passages are instant, reliable, work offline, and never spend the
// guest AI quota on a tap. That IS the "invisible AI" the card is after: the
// reader taps a feeling and scripture that fits simply appears — no chatbot, no
// latency, no list to wade through. The only model call in the whole flow is the
// optional "Pray with this", which reuses the existing quick-prayer engine.
//
// Each feeling carries a selection of passages, not just one. The first visit
// leads with passages[0] (the strongest opener); after that the lead rotates so
// a reader who returns to the same feeling gets a different verse rather than the
// same one every time. "Show another" walks the rest of the selection. The
// `context` line is the quiet why beneath the verse — plain, no jargon, no sermon.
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
      {
        bookId: '1+peter', bookName: '1 Peter', chapter: 5, verse: 7,
        verseText: 'Casting all your care upon him; for he careth for you.',
        context: 'The worry isn’t carried alone — you hand the whole weight over to someone who actually cares that you’re holding it.',
      },
      {
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verse: 34,
        verseText: 'Take therefore no thought for the morrow: for the morrow shall take thought for the things of itself. Sufficient unto the day is the evil thereof.',
        context: 'Tomorrow’s borrowed weight set down — you’re only ever asked to meet today.',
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
      {
        bookId: '2+timothy', bookName: '2 Timothy', chapter: 1, verse: 7,
        verseText: 'For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.',
        context: 'Names what fear is not — not from God, and not the final word over you.',
      },
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 27, verse: 1,
        verseText: 'The LORD is my light and my salvation; whom shall I fear? the LORD is the strength of my life; of whom shall I be afraid?',
        context: 'Fear shrinks when you name who’s with you — your light, your rescue, your strength.',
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
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 73, verse: 26,
        verseText: 'My flesh and my heart faileth: but God is the strength of my heart, and my portion for ever.',
        context: 'When your own strength runs out, his doesn’t — he becomes the strength underneath you.',
      },
      {
        bookId: 'galatians', bookName: 'Galatians', chapter: 6, verse: 9,
        verseText: 'And let us not be weary in well doing: for in due season we shall reap, if we faint not.',
        context: 'For the tired who keep going — a harvest is coming, so don’t quit just before it.',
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
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 42, verse: 11,
        verseText: 'Why art thou cast down, O my soul? and why art thou disquieted within me? hope thou in God: for I shall yet praise him, who is the health of my countenance, and my God.',
        context: 'A soul talking itself back toward hope — naming how low it is, then turning it to God.',
      },
      {
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 40, verse: 29,
        verseText: 'He giveth power to the faint; and to them that have no might he increaseth strength.',
        context: 'Made for the empty-handed — power given exactly where there’s none left.',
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
      {
        bookId: 'john', bookName: 'John', chapter: 14, verse: 18,
        verseText: 'I will not leave you comfortless: I will come to you.',
        context: 'Jesus to his friends before leaving — not abandoned, but come back for.',
      },
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 25, verse: 16,
        verseText: 'Turn thee unto me, and have mercy upon me; for I am desolate and afflicted.',
        context: 'Loneliness prayed plainly — desolate, and still turning toward the One who hears.',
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
      {
        bookId: 'james', bookName: 'James', chapter: 4, verse: 7,
        verseText: 'Submit yourselves therefore to God. Resist the devil, and he will flee from you.',
        context: 'A way out in two moves — yield to God, stand against the pull, and watch it lose its grip.',
      },
      {
        bookId: 'matthew', bookName: 'Matthew', chapter: 26, verse: 41,
        verseText: 'Watch and pray, that ye enter not into temptation: the spirit indeed is willing, but the flesh is weak.',
        context: 'Jesus names the gap between wanting good and doing it — and points you to watching and prayer.',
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
      {
        bookId: '1+thessalonians', bookName: '1 Thessalonians', chapter: 5, verse: 18,
        verseText: 'In every thing give thanks: for this is the will of God in Christ Jesus concerning you.',
        context: 'Thanks not only for the easy days — a way of seeing that holds in everything.',
      },
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 100, verse: 4,
        verseText: 'Enter into his gates with thanksgiving, and into his courts with praise: be thankful unto him, and bless his name.',
        context: 'Gratitude as the way in — thanks is how you come close.',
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
      {
        bookId: 'james', bookName: 'James', chapter: 1, verse: 19, verseEnd: 20,
        verseText: 'Wherefore, my beloved brethren, let every man be swift to hear, slow to speak, slow to wrath: For the wrath of man worketh not the righteousness of God.',
        context: 'A slower way through heat — quick to listen, slow to flare, because anger rarely builds what it promises.',
      },
      {
        bookId: 'proverbs', bookName: 'Proverbs', chapter: 15, verse: 1,
        verseText: 'A soft answer turneth away wrath: but grievous words stir up anger.',
        context: 'Names how anger cools or climbs — often it turns on the very next word you choose.',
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
      {
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 4, verse: 8, verseEnd: 9,
        verseText: 'We are troubled on every side, yet not distressed; we are perplexed, but not in despair; Persecuted, but not forsaken; cast down, but not destroyed.',
        context: 'Pressed from every side, but the sentence never ends in defeat — not crushed, not abandoned, not done.',
      },
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 18, verse: 6,
        verseText: 'In my distress I called upon the LORD, and cried unto my God: he heard my voice out of his temple, and my cry came before him, even into his ears.',
        context: 'When it’s too much, the cry still lands — heard, all the way in.',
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
      {
        bookId: 'romans', bookName: 'Romans', chapter: 8, verse: 1,
        verseText: 'There is therefore now no condemnation to them which are in Christ Jesus, who walk not after the flesh, but after the Spirit.',
        context: 'The verdict over you, said plainly — no condemnation, full stop.',
      },
      {
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 1, verse: 18,
        verseText: 'Come now, and let us reason together, saith the LORD: though your sins be as scarlet, they shall be as white as snow; though they be red like crimson, they shall be as wool.',
        context: 'An offer, not a sentence — the deepest stain made white as snow.',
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
      {
        bookId: 'james', bookName: 'James', chapter: 1, verse: 5,
        verseText: 'If any of you lack wisdom, let him ask of God, that giveth to all men liberally, and upbraideth not; and it shall be given him.',
        context: 'Doubt can just ask — God gives freely, and never holds the question against you.',
      },
      {
        bookId: 'proverbs', bookName: 'Proverbs', chapter: 3, verse: 5,
        verseText: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.',
        context: 'When it doesn’t add up, trust isn’t pretending to understand — it’s leaning on the One who does.',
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
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 147, verse: 3,
        verseText: 'He healeth the broken in heart, and bindeth up their wounds.',
        context: 'Grief isn’t left raw — a God who tends the break himself.',
      },
      {
        bookId: 'john', bookName: 'John', chapter: 11, verse: 35,
        verseText: 'Jesus wept.',
        context: 'The shortest verse, and one of the kindest — God in tears at a grave, grief he doesn’t rush.',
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
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 62, verse: 1,
        verseText: 'Truly my soul waiteth upon God: from him cometh my salvation.',
        context: 'For the soul that can’t settle — rest found in waiting, not in solving.',
      },
      {
        bookId: 'psalms', bookName: 'Psalms', chapter: 131, verse: 2,
        verseText: 'Surely I have behaved and quieted myself, as a child that is weaned of his mother: my soul is even as a weaned child.',
        context: 'A picture of a quieted soul — not striving, just resting like a child held.',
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
      {
        bookId: 'romans', bookName: 'Romans', chapter: 15, verse: 13,
        verseText: 'Now the God of hope fill you with all joy and peace in believing, that ye may abound in hope through the power of the Holy Ghost.',
        context: 'Hope isn’t worked up — it’s filled in, by the God it belongs to.',
      },
      {
        bookId: 'romans', bookName: 'Romans', chapter: 8, verse: 28,
        verseText: 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.',
        context: 'When the road looks wasted — nothing here is finally lost; it’s being worked toward good.',
      },
    ],
  },
];
