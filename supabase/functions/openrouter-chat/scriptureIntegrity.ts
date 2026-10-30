export type VerifiedScripturePassage = {
  id: string;
  reference: string;
  text: string;
};

type StructuredPart =
  | { type: "text"; text: string }
  | { type: "citation"; passageId: string }
  | { type: "scripture"; passageId: string; quote: string };

const BOOK_NAMES = [
  "Genesis",
  "Exodus",
  "Leviticus",
  "Numbers",
  "Deuteronomy",
  "Joshua",
  "Judges",
  "Ruth",
  "1 Samuel",
  "2 Samuel",
  "1 Kings",
  "2 Kings",
  "1 Chronicles",
  "2 Chronicles",
  "Ezra",
  "Nehemiah",
  "Esther",
  "Job",
  "Psalm",
  "Psalms",
  "Proverbs",
  "Ecclesiastes",
  "Song of Solomon",
  "Isaiah",
  "Jeremiah",
  "Lamentations",
  "Ezekiel",
  "Daniel",
  "Hosea",
  "Joel",
  "Amos",
  "Obadiah",
  "Jonah",
  "Micah",
  "Nahum",
  "Habakkuk",
  "Zephaniah",
  "Haggai",
  "Zechariah",
  "Malachi",
  "Matthew",
  "Mark",
  "Luke",
  "John",
  "Acts",
  "Romans",
  "1 Corinthians",
  "2 Corinthians",
  "Galatians",
  "Ephesians",
  "Philippians",
  "Colossians",
  "1 Thessalonians",
  "2 Thessalonians",
  "1 Timothy",
  "2 Timothy",
  "Titus",
  "Philemon",
  "Hebrews",
  "James",
  "1 Peter",
  "2 Peter",
  "1 John",
  "2 John",
  "3 John",
  "Jude",
  "Revelation",
] as const;

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const BOOK_PATTERN = BOOK_NAMES
  .slice()
  .sort((a, b) => b.length - a.length)
  .map(escapeRegExp)
  .join("|");

const NAMED_REFERENCE_RE = new RegExp(
  `\\b(?:[123]\\s+)?(?:${BOOK_PATTERN})\\.?\\s+\\d+(?::\\d+(?:\\s*[-–—]\\s*\\d+)?)?`,
  "i",
);

// Also catches malformed names that are not in the canonical list, such as
// "1 Peters 5:7". False positives are acceptable inside model output: the
// model can simply express the same interpretation without a reference.
const GENERIC_CHAPTER_VERSE_RE =
  /\b(?:[123]\s+)?[A-Z][A-Za-z]+(?:\s+(?:of|the|[A-Z][A-Za-z]+)){0,3}\.?\s+\d+\s*:\s*\d+\b/i;
// Catch chapter-only and spelled-out reference forms even when the model uses a
// fabricated book name (for example, "Hezekiah 3" or "John chapter 3").
// Ordinary numbered UI language such as "Day 3" is deliberately excluded.
const GENERIC_NAMED_CHAPTER_RE =
  /\b(?:[123]\s+)?[A-Z][A-Za-z]+(?:\s+(?:of|the|[A-Z][A-Za-z]+)){0,3}\.?\s+(?:chapter\s+\d+|\d+\s+(?:says?|reads?|states?|teaches?|declares?|promises?|assures?|reminds?))\b/i;
const FABRICATED_BOOK_RE =
  /\b(?:[Bb]ook|[Gg]ospel|[Ll]etter|[Ee]pistle)\s+of\s+(?:[123]\s+)?[A-Z][A-Za-z]+(?:\s+(?:of|the|[A-Z][A-Za-z]+)){0,3}\b/;
const GENERIC_VERSE_NUMBER_RE = /\b(?:chapter|verses?)\s+\d+\b/i;

const DOUBLE_QUOTE_RE = /["“”]/;
const CURLY_SINGLE_QUOTE_RE = /‘[^’\n]{2,}’/;
const STRAIGHT_SINGLE_QUOTE_RE =
  /(?:^|[\s([{])'[^\n]{2,}'(?=$|[\s)\]},.;:!?])/;
const SCRIPTURE_ATTRIBUTION_RE =
  /\b(?:(?:(?:the\s+)?(?:bible|scripture|passage|verse|text)|(?:your|god'?s)\s+word)\s+(?:says?|reads?|states?|teaches?|declares?|promises?|assures?|reminds?|tells?\s+us)|it\s+is\s+written)\b/i;
const DECIMAL_NUMERAL_RE = /\d/;
// A chapter-colon-verse pair with no book name at all ("found at 56:3") — the
// one reference shape the named/generic patterns above cannot see.
const BARE_CHAPTER_VERSE_RE = /\b\d+\s*:\s*\d+\b/;
// A proper noun immediately followed by a small number mid-sentence reads as a
// Scripture location ("Read Rom 50", "see Hezekiah 3") even when the book name
// is fabricated or abbreviated, so the named patterns above miss it.
// Sentence-initial capitals are exempt so ordinary counting ("About 40 of
// them...") survives, and a trailing measure word ("Egypt 400 years") marks
// the number as a quantity rather than a chapter.
// Era markers ("AD 70", "BC 586") are dates, never book names, and distances
// ("Ur 200 miles from Haran") are quantities — both are ordinary historical
// prose the explain/devotional prompts ask for.
const MIDSENTENCE_NAME_NUMBER_RE =
  /(?<=[\p{Ll},;]\s+(?:[123]\s+)?)(?!(?:AD|BC|CE|BCE)\b)\p{Lu}\p{L}+(?:['’]\p{L}+)?\.?\s+\d{1,3}\b(?![,.]?\d)(?!\s*(?:years?|days?|weeks?|months?|hours?|minutes?|times?|people|persons?|men|women|children|disciples?|apostles?|tribes?|loaves|fish(?:es)?|baskets?|coins?|talents?|denarii|pieces?|sheep|percent|%|miles?|kilomet(?:er|re)s?|km|feet|foot|cubits?|inch(?:es)?|met(?:er|re)s?|yards?|stadia|furlongs?))/u;
const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const SOURCE_COPY_MIN_WORDS = 5;

function stripJsonFence(content: string): string {
  return content
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

// Ordinary numbers ("5,000 people", "40 days") are legitimate interpretation;
// only reference-shaped digits are rejected. The prompts ban references and
// quotations, not counting, so this must match or correct answers fail closed.
export function referenceFreeText(content: string): boolean {
  const clean = content.trim();
  return (
    clean.length > 0 &&
    !BARE_CHAPTER_VERSE_RE.test(clean) &&
    !MIDSENTENCE_NAME_NUMBER_RE.test(clean) &&
    !hasUnverifiedScriptureSyntax(clean, false)
  );
}

// A search relevance note describes the verse it rides with, and the app shows
// that verse's real text beside it — so "This verse teaches..." is
// interpretation there, not a claimed quotation (the same line Ask prose
// already draws). Quotes stay banned and only the attribution ban is lifted,
// because a note about a specific verse can hardly avoid it. The note may also
// name the results it rides beside (passed as `results`): a query like "where
// should I start reading" forces every honest note into "The Gospel of John…",
// and those locations are server-validated rows, not model inventions — the
// same verified-mention escape Ask prose needed. Any other location still
// fails the note.
export function referenceFreeRelevanceNote(
  content: string,
  results: VerifiedScripturePassage[] = [],
): boolean {
  const clean = content.trim();
  if (clean.length === 0) return false;
  const residue = withoutVerifiedReferenceMentions(clean, results);
  if (residue === null) return false;
  return (
    !BARE_CHAPTER_VERSE_RE.test(residue) &&
    !MIDSENTENCE_NAME_NUMBER_RE.test(residue) &&
    !hasUnverifiedScriptureSyntax(residue, false, true)
  );
}

// Journey titles, subtitles, and themes promise numeral-free copy (reading
// locations live only in the structured book/chapter/verse fields), so any
// digit there is a smuggled reference rather than ordinary counting.
export function numeralFreeText(content: string): boolean {
  return referenceFreeText(content) && !DECIMAL_NUMERAL_RE.test(content);
}

function hasUnverifiedScriptureSyntax(
  content: string,
  allowGenericVerseNumbers: boolean,
  allowAttribution = false,
): boolean {
  return (
    DOUBLE_QUOTE_RE.test(content) ||
    CURLY_SINGLE_QUOTE_RE.test(content) ||
    STRAIGHT_SINGLE_QUOTE_RE.test(content) ||
    NAMED_REFERENCE_RE.test(content) ||
    GENERIC_CHAPTER_VERSE_RE.test(content) ||
    GENERIC_NAMED_CHAPTER_RE.test(content) ||
    FABRICATED_BOOK_RE.test(content) ||
    (!allowAttribution && SCRIPTURE_ATTRIBUTION_RE.test(content)) ||
    (!allowGenericVerseNumbers && GENERIC_VERSE_NUMBER_RE.test(content))
  );
}

type WordToken = {
  normalized: string;
  start: number;
  end: number;
};

function wordTokens(value: string): WordToken[] {
  const tokens: WordToken[] = [];
  WORD_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = WORD_RE.exec(value)) !== null) {
    tokens.push({
      normalized: match[0].toLowerCase().replace(/’/g, "'"),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

function copiesSourcePhrase(
  content: string,
  source: string,
  minWords = SOURCE_COPY_MIN_WORDS,
): boolean {
  const contentWords = wordTokens(content).map((word) => word.normalized);
  const numberedLines = [
    ...source.matchAll(/(?:^|\n)\s*\d+\.\s*([^\n]+)/g),
  ].map((match) => match[1]);
  const sourceSegments = numberedLines.length > 0 ? numberedLines : [source];

  for (const segment of sourceSegments) {
    const sourceWords = wordTokens(segment).map((word) => word.normalized);
    const phraseWords = Math.min(minWords, sourceWords.length);
    if (phraseWords < 2 || contentWords.length < phraseWords) continue;

    const sourcePhrases = new Set<string>();
    for (
      let index = 0;
      index <= sourceWords.length - phraseWords;
      index += 1
    ) {
      sourcePhrases.add(
        sourceWords
          .slice(index, index + phraseWords)
          .join(" "),
      );
    }
    for (
      let index = 0;
      index <= contentWords.length - phraseWords;
      index += 1
    ) {
      const phrase = contentWords
        .slice(index, index + phraseWords)
        .join(" ");
      if (sourcePhrases.has(phrase)) return true;
    }
  }
  return false;
}

export function referenceFreeInterpretation(
  content: string,
  _passageTexts: string[],
): boolean {
  // Interpretation may naturally reuse short biblical wording ("Jesus wept",
  // "God is love") without claiming a quotation. Quotation marks and all
  // named references are still rejected; exact quotes remain available only
  // through the structured server-rendered Scripture path. Attribution
  // ("this passage reminds us...") is allowed here for the same reason it is
  // in relevance notes: every interpretation surface renders beside the real
  // server-rendered passage text, so pointing at it is interpretation, not a
  // claimed quotation — and devotional prose can hardly avoid it (the
  // journey-day explanation converged on "this passage reminds us" on every
  // attempt and failed closed).
  const clean = content.trim();
  return (
    clean.length > 0 &&
    !BARE_CHAPTER_VERSE_RE.test(clean) &&
    !MIDSENTENCE_NAME_NUMBER_RE.test(clean) &&
    !hasUnverifiedScriptureSyntax(clean, false, true)
  );
}

function exactSourceQuote(source: string, requested: string): string | null {
  const sourceWords = wordTokens(source);
  const requestedWords = wordTokens(requested);
  if (
    requestedWords.length < 2 ||
    requestedWords.map((word) => word.normalized).join(" ").length < 6
  ) {
    return null;
  }

  for (
    let startIndex = 0;
    startIndex <= sourceWords.length - requestedWords.length;
    startIndex += 1
  ) {
    const matches = requestedWords.every(
      (word, offset) =>
        sourceWords[startIndex + offset]?.normalized === word.normalized,
    );
    if (!matches) continue;
    const first = sourceWords[startIndex];
    const last = sourceWords[startIndex + requestedWords.length - 1];
    return source.slice(first.start, last.end);
  }
  return null;
}

function parseStructuredParts(content: string): StructuredPart[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonFence(content));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (!hasOnlyKeys(record, ["parts"]) || !Array.isArray(record.parts)) {
    return null;
  }
  if (record.parts.length < 1 || record.parts.length > 30) return null;

  const parts: StructuredPart[] = [];
  for (const raw of record.parts) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const part = raw as Record<string, unknown>;
    if (part.type === "text") {
      if (
        !hasOnlyKeys(part, ["type", "text"]) ||
        typeof part.text !== "string" ||
        !referenceFreeText(part.text) ||
        part.text.length > 2_000
      ) {
        return null;
      }
      parts.push({ type: "text", text: part.text.trim() });
      continue;
    }
    if (part.type === "citation") {
      if (
        !hasOnlyKeys(part, ["type", "passageId"]) ||
        typeof part.passageId !== "string"
      ) {
        return null;
      }
      parts.push({ type: "citation", passageId: part.passageId });
      continue;
    }
    if (part.type === "scripture") {
      if (
        !hasOnlyKeys(part, ["type", "passageId", "quote"]) ||
        typeof part.passageId !== "string" ||
        typeof part.quote !== "string"
      ) {
        return null;
      }
      parts.push({
        type: "scripture",
        passageId: part.passageId,
        quote: part.quote,
      });
      continue;
    }
    return null;
  }
  return parts;
}

export function renderStructuredScriptureResponse(
  content: string,
  passages: VerifiedScripturePassage[],
  requireScripture = true,
  // How many words in a row of an unquoted passage the prose may repeat.
  copyMinWords = SOURCE_COPY_MIN_WORDS,
): string | null {
  const parts = parseStructuredParts(content);
  if (!parts) return null;

  const byId = new Map(passages.map((passage) => [passage.id, passage]));
  const rendered: string[] = [];
  let scriptureParts = 0;

  // A prose echo of a passage's wording is licensed only when the answer also
  // renders that passage through a verified QUOTE part: the reader sees the
  // real word-for-word-checked text right beside the echo, and the copy check
  // only ever fires on wording genuinely present in the real passage, so the
  // escape cannot admit fabricated Scripture. The model reliably quotes ONE
  // clause while paraphrasing another of the same verse (the Aug 26 Genesis 6
  // passage-chat 502s did this on every attempt), so the license covers the
  // whole quoted passage, not just the quoted words. A citation alone licenses
  // nothing — verse text in prose with a bare trailing reference reads as a
  // quotation and would blend model words into the verse — and echoing a
  // passage the answer never quotes stays rejected. Quotes are verified up
  // front because prose often precedes its quote.
  const quotedPassageIds = new Set<string>();
  for (const part of parts) {
    if (part.type !== "scripture") continue;
    const passage = byId.get(part.passageId);
    if (!passage) return null;
    if (!exactSourceQuote(passage.text, part.quote)) return null;
    quotedPassageIds.add(part.passageId);
  }

  // A quote already ends with its reference, so a citation of the same
  // passage right after it would print the reference twice ("John 3:5 John
  // 3:5"), and one standing alone after the closing sentence ("…to life.
  // John 3:3") repeats a reference the reader already has. Both are dropped;
  // a citation woven into a sentence ("as John 3:3 shows") always stays.
  let justQuoted: string | null = null;
  const shown = new Set<string>();
  for (const [index, part] of parts.entries()) {
    if (part.type === "text") {
      if (
        passages.some((passage) =>
          !quotedPassageIds.has(passage.id) &&
          copiesSourcePhrase(part.text, passage.text, copyMinWords)
        )
      ) {
        return null;
      }
      rendered.push(part.text);
      if (/[^\s,.;:!?]/.test(part.text)) justQuoted = null;
      continue;
    }
    const passage = byId.get(part.passageId);
    if (!passage) return null;
    scriptureParts += 1;
    if (part.type === "citation") {
      const next = parts[index + 1];
      const trailingTag = shown.has(part.passageId) &&
        /[.!?]["”’]?\s*$/.test(rendered[rendered.length - 1] ?? "") &&
        (!next || (next.type === "text" && !/[^\s,.;:!?]/.test(next.text)));
      if (justQuoted !== part.passageId && !trailingTag) rendered.push(passage.reference);
      shown.add(part.passageId);
      justQuoted = null;
      continue;
    }
    const exact = exactSourceQuote(passage.text, part.quote);
    if (!exact) return null;
    rendered.push(`“${exact}” ${passage.reference}`);
    shown.add(part.passageId);
    justQuoted = part.passageId;
  }

  if (requireScripture && scriptureParts === 0) return null;
  const answer = rendered
    .join(" ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
  return answer || null;
}

// Ask answers need to read as one natural piece of prose, but the model must
// still never be trusted to type a Bible quotation or reference itself. The
// model therefore writes a normal answer with opaque Scripture placeholders:
//
//   {"answer":"God does not ask you to call danger safe. {{scripture:P1|A
//   prudent person foresees danger and takes precautions}}. Keeping distance
//   can be an act of wisdom."}
//
// Only this renderer turns the placeholder into visible Scripture. The phrase
// must be an exact contiguous match from the server-fetched passage and the
// canonical reference comes from that same passage. Punctuation stays in the
// model's surrounding prose, so a verified verse can flow inside a sentence
// without the broken joins the older free-form parts array could produce.
const NATURAL_SCRIPTURE_TOKEN_RE =
  /\{\{scripture:(P\d+)\|([^{}\n]+)\}\}/g;

// A named reference the model types is allowed only when it points at
// Scripture the server itself fetched for this request. Asking about "Psalm
// 23" makes any honest answer echo "Psalm 23", so banning every named
// reference made those questions fail closed on all attempts (a 502). The
// location is still never trusted: a chapter mention must match a verified
// passage's chapter, a verse or range must name only verified verses, and
// everything else — invented books, unfetched chapters, wrong verses — is
// rejected exactly as before.
const NAMED_REFERENCE_MENTION_RE = new RegExp(
  `\\b((?:[123]\\s+)?(?:${BOOK_PATTERN}))\\.?\\s+(\\d+)(?::(\\d+)(?:\\s*[-–—]\\s*(\\d+))?)?`,
  "gi",
);

// A whole-book phrase ("the book of Psalms", "the letter of 1 Peter") asserts
// no verse content, so it is safe whenever it names a verified passage's book.
// Asking "what book should I read" makes any honest answer use exactly this
// phrasing, so leaving it to FABRICATED_BOOK_RE failed those questions closed.
// Phrases naming any other book still fall through to FABRICATED_BOOK_RE.
const BOOK_PHRASE_MENTION_RE = new RegExp(
  `\\b(?:[Bb]ook|[Gg]ospel|[Ll]etter|[Ee]pistle)\\s+of\\s+((?:[123]\\s+)?(?:${BOOK_PATTERN}))(?!\\.?\\s*\\d)\\b`,
  "g",
);

// Spelled-out locations ("Habakkuk chapter 3", "chapter 11 of John", a bare
// "verse 3") are the verified-mention problem in a different syntax — the
// reader's own question wording steers the model into the word "chapter", and
// the generic bans rejected it even when the server had fetched that exact
// chapter. Each form is blanked only when it matches a verified passage;
// anything else still falls through to the generic bans below.
const BOOK_CHAPTER_WORD_RE = new RegExp(
  `\\b((?:[123]\\s+)?(?:${BOOK_PATTERN}))\\.?,?\\s+chapter\\s+(\\d+)\\b`,
  "gi",
);
const CHAPTER_OF_BOOK_RE = new RegExp(
  `\\bchapter\\s+(\\d+)\\s+of\\s+(?:the\\s+)?(?:(?:book|gospel|letter|epistle)\\s+of\\s+)?((?:[123]\\s+)?(?:${BOOK_PATTERN}))\\b`,
  "gi",
);
const BARE_CHAPTER_WORD_RE = /\bchapter\s+(\d+)\b/gi;
const BARE_VERSE_WORD_RE = /\bverses?\s+(\d+)(?:\s*[-–—]\s*(\d+))?\b/gi;

// "Psalm 56" and "Psalms 56" are the same chapter; comparing both sides after
// the same strip keeps singular/plural naming from failing a verified mention.
const normalizedBookName = (name: string) =>
  name.toLowerCase().replace(/\s+/g, " ").trim().replace(/s$/, "");

function verifiedChapterVerses(
  passages: VerifiedScripturePassage[],
): Map<string, Set<number>> {
  const chapters = new Map<string, Set<number>>();
  for (const passage of passages) {
    const match = passage.reference.match(/^(.*)\s+(\d+):(\d+)$/);
    if (!match) continue;
    const key = `${normalizedBookName(match[1])} ${match[2]}`;
    const verses = chapters.get(key) ?? new Set<number>();
    verses.add(Number(match[3]));
    chapters.set(key, verses);
  }
  return chapters;
}

// Returns the chunk with verified reference mentions blanked out — so the
// generic reference patterns below vet only what the model added on its own —
// or null when any named reference points outside the verified passages.
function withoutVerifiedReferenceMentions(
  chunk: string,
  passages: VerifiedScripturePassage[],
): string | null {
  const chapters = verifiedChapterVerses(passages);
  const verifiedBooks = new Set(
    [...chapters.keys()].map((key) => key.replace(/\s+\d+$/, "")),
  );
  let unverified = false;
  NAMED_REFERENCE_MENTION_RE.lastIndex = 0;
  const residue = chunk.replace(
    NAMED_REFERENCE_MENTION_RE,
    (whole, book: string, chapter: string, verse?: string, rangeEnd?: string) => {
      const verses = chapters.get(`${normalizedBookName(book)} ${chapter}`);
      if (!verses) {
        unverified = true;
        return whole;
      }
      if (verse !== undefined) {
        const start = Number(verse);
        const end = rangeEnd !== undefined ? Number(rangeEnd) : start;
        if (end < start || end - start > 20) {
          unverified = true;
          return whole;
        }
        for (let v = start; v <= end; v += 1) {
          if (!verses.has(v)) {
            unverified = true;
            return whole;
          }
        }
      }
      return " ";
    },
  );
  if (unverified) return null;
  const chapterNumbers = new Set(
    [...chapters.keys()].map((key) => key.match(/\d+$/)?.[0] ?? ""),
  );
  const verseNumbers = new Set(
    [...chapters.values()].flatMap((verses) => [...verses]),
  );
  BOOK_CHAPTER_WORD_RE.lastIndex = 0;
  CHAPTER_OF_BOOK_RE.lastIndex = 0;
  BOOK_PHRASE_MENTION_RE.lastIndex = 0;
  BARE_CHAPTER_WORD_RE.lastIndex = 0;
  BARE_VERSE_WORD_RE.lastIndex = 0;
  return residue
    .replace(BOOK_CHAPTER_WORD_RE, (whole, book: string, chapter: string) =>
      chapters.has(`${normalizedBookName(book)} ${chapter}`) ? " " : whole,
    )
    .replace(CHAPTER_OF_BOOK_RE, (whole, chapter: string, book: string) =>
      chapters.has(`${normalizedBookName(book)} ${chapter}`) ? " " : whole,
    )
    .replace(BOOK_PHRASE_MENTION_RE, (whole, book: string) =>
      verifiedBooks.has(normalizedBookName(book)) ? " " : whole,
    )
    .replace(BARE_CHAPTER_WORD_RE, (whole, chapter: string) =>
      chapterNumbers.has(chapter) ? " " : whole,
    )
    .replace(BARE_VERSE_WORD_RE, (whole, start: string, end?: string) => {
      const from = Number(start);
      const to = end !== undefined ? Number(end) : from;
      if (to < from || to - from > 20) return whole;
      for (let verse = from; verse <= to; verse += 1) {
        if (!verseNumbers.has(verse)) return whole;
      }
      return " ";
    });
}

function naturalTextChunkIsSafe(
  chunk: string,
  passages: VerifiedScripturePassage[],
  quotedPassageIds: Set<string> = new Set(),
): boolean {
  if (!chunk.trim()) return true;
  const residue = withoutVerifiedReferenceMentions(chunk, passages);
  if (residue === null) return false;
  // Ask is allowed to interpret Scripture in ordinary language. Phrases such
  // as "Scripture does not promise an easy life" are commentary, not a claimed
  // quotation, so rejecting them makes otherwise natural answers fail closed.
  // Reserve only actual quote markers and Scripture-reference syntax for the
  // verified token path.
  if (
    DOUBLE_QUOTE_RE.test(residue) ||
    CURLY_SINGLE_QUOTE_RE.test(residue) ||
    STRAIGHT_SINGLE_QUOTE_RE.test(residue) ||
    NAMED_REFERENCE_RE.test(residue) ||
    GENERIC_CHAPTER_VERSE_RE.test(residue) ||
    GENERIC_NAMED_CHAPTER_RE.test(residue) ||
    FABRICATED_BOOK_RE.test(residue) ||
    GENERIC_VERSE_NUMBER_RE.test(residue) ||
    BARE_CHAPTER_VERSE_RE.test(residue)
  ) {
    return false;
  }
  // Prose may echo the wording of a passage this answer quotes through the
  // verified token path — the real verse renders beside the echo, and the copy
  // check only fires on wording genuinely present in the real passage (see the
  // structured renderer's licensing note). Unquoted passages stay protected.
  return !passages.some((passage) =>
    !quotedPassageIds.has(passage.id) &&
    copiesSourcePhrase(chunk, passage.text)
  );
}

export function renderNaturalScriptureResponse(
  content: string,
  passages: VerifiedScripturePassage[],
  requireScripture = true,
): string | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonFence(content));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (
    !hasOnlyKeys(record, ["answer"]) ||
    typeof record.answer !== "string" ||
    !record.answer.trim() ||
    record.answer.length > 3_000
  ) {
    return null;
  }

  const answer = record.answer;
  const byId = new Map(passages.map((passage) => [passage.id, passage]));
  const rendered: string[] = [];
  let cursor = 0;
  let scriptureCount = 0;

  // Verify every token's quote up front (prose usually precedes its token) so
  // prose chunks may echo the passages this answer quotes through the
  // verified path (see naturalTextChunkIsSafe).
  const quotedPassageIds = new Set<string>();
  NATURAL_SCRIPTURE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = NATURAL_SCRIPTURE_TOKEN_RE.exec(answer)) !== null) {
    const passage = byId.get(match[1]);
    if (!passage) return null;
    if (!exactSourceQuote(passage.text, match[2])) return null;
    quotedPassageIds.add(match[1]);
  }

  NATURAL_SCRIPTURE_TOKEN_RE.lastIndex = 0;

  while ((match = NATURAL_SCRIPTURE_TOKEN_RE.exec(answer)) !== null) {
    const prose = answer.slice(cursor, match.index);
    if (!naturalTextChunkIsSafe(prose, passages, quotedPassageIds)) return null;
    // A verified quotation may follow a natural lead-in (usually a colon), but
    // it must never be substituted for a noun as the old citation-only parts
    // could be (for example, "A Proverbs 22:3 is one who...").
    if (/(?:^|[\s(])(?:a|an|the)\s*$/i.test(prose)) return null;

    rendered.push(prose);

    const passage = byId.get(match[1]);
    if (!passage) return null;
    const exact = exactSourceQuote(passage.text, match[2]);
    if (!exact) return null;
    const afterToken = answer.slice(match.index + match[0].length);
    const nextVisible = afterToken.match(/\S/)?.[0];
    // The model owns the surrounding sentence, but the server repairs the one
    // deterministic boundary it can recognize safely: a token at the end of an
    // answer, or one followed by a new capitalized sentence without a mark.
    // Lowercase continuations remain untouched so inline uses stay natural.
    const repairedPunctuation =
      !nextVisible || /\p{Lu}/u.test(nextVisible) ? "." : "";
    // Some verses contain spoken dialogue inside the selected phrase. Render
    // those source quotation marks as nested single marks so the outer verse
    // quotation remains readable. Normalize provider spacing before punctuation
    // without changing any words.
    const nestedOpenCount = exact.match(/“/g)?.length ?? 0;
    const nestedCloseCount = exact.match(/”/g)?.length ?? 0;
    let displayQuote = exact
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/[“"]/g, "‘")
      .replace(/[”"]/g, "’");
    if (nestedOpenCount > nestedCloseCount) {
      displayQuote += "’".repeat(nestedOpenCount - nestedCloseCount);
    } else if (nestedCloseCount > nestedOpenCount) {
      displayQuote =
        "‘".repeat(nestedCloseCount - nestedOpenCount) + displayQuote;
    }
    rendered.push(
      `“${displayQuote}” ${passage.reference}${repairedPunctuation}`,
    );
    scriptureCount += 1;
    if (scriptureCount > 8) return null;
    cursor = match.index + match[0].length;
  }

  const tail = answer.slice(cursor);
  if (!naturalTextChunkIsSafe(tail, passages, quotedPassageIds)) return null;
  rendered.push(tail);

  // Any leftover brace pair is either a malformed token or an attempt to add a
  // second template language. Reject it instead of showing raw control syntax.
  const result = rendered.join("").trim();
  if (result.includes("{{") || result.includes("}}")) return null;
  if (requireScripture && scriptureCount === 0) return null;
  return result || null;
}

function passageVerseNumbers(passageText: string): Set<number> {
  const numbers = new Set<number>();
  const lineNumber = /(?:^|\n)\s*(\d+)\.\s+/g;
  let match: RegExpExecArray | null;
  while ((match = lineNumber.exec(passageText)) !== null) {
    numbers.add(Number(match[1]));
  }
  return numbers;
}

export function reflectionVerseNumbersAreValid(
  content: string,
  passageText: string,
): boolean {
  let question = "";
  try {
    const parsed = JSON.parse(stripJsonFence(content)) as {
      question?: unknown;
    };
    question =
      typeof parsed.question === "string" ? parsed.question.trim() : "";
  } catch {
    return false;
  }
  if (!question) return false;
  if (hasUnverifiedScriptureSyntax(question, true)) return false;
  if (copiesSourcePhrase(question, passageText)) return false;

  const allowed = passageVerseNumbers(passageText);
  if (allowed.size === 0) return false;

  const reference = /\bverses?\s+(\d+)(?:\s*[-–—]\s*(\d+))?/gi;
  let found = false;
  let match: RegExpExecArray | null;
  while ((match = reference.exec(question)) !== null) {
    found = true;
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (end < start) return false;
    for (let verse = start; verse <= end; verse += 1) {
      if (!allowed.has(verse)) return false;
    }
  }
  return found;
}
