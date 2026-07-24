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
// Same shape, but a canonical name after "Gospel of" is a real title rather than
// an invented book. Only surfaces whose book is already pinned to a verified
// structured field may use this — see referenceFreeTitledText.
const FABRICATED_UNCANONICAL_BOOK_RE = new RegExp(
  `\\b(?:[Bb]ook|[Gg]ospel|[Ll]etter|[Ee]pistle)\\s+of\\s+(?!(?:${BOOK_PATTERN})\\b)(?:[123]\\s+)?[A-Z][A-Za-z]+(?:\\s+(?:of|the|[A-Z][A-Za-z]+)){0,3}\\b`,
);
// Permitting a real title must not permit putting words in that book's mouth.
// The strict rule blocked "the book of Psalms says God is our refuge" only as a
// side effect of banning the title outright, so state the ban directly. Naming
// what a book IS ("provides an orderly account") stays allowed; claiming what it
// SAYS does not — that is the unverified-quotation path the token flow owns.
const TITLED_BOOK_ATTRIBUTION_RE = new RegExp(
  `\\b(?:[Bb]ook|[Gg]ospel|[Ll]etter|[Ee]pistle)\\s+of\\s+(?:[123]\\s+)?[A-Z][A-Za-z]+(?:\\s+(?:of|the|[A-Z][A-Za-z]+)){0,3}\\s+(?:says?|reads?|states?|teaches?|declares?|promises?|assures?|reminds?|records?|tells?\\s+us)\\b`,
  "i",
);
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
const MIDSENTENCE_NAME_NUMBER_RE =
  /(?<=[\p{Ll},;]\s+(?:[123]\s+)?)\p{Lu}\p{L}+(?:['’]\p{L}+)?\.?\s+\d{1,3}\b(?![,.]?\d)(?!\s*(?:years?|days?|weeks?|months?|hours?|minutes?|times?|people|persons?|men|women|children|disciples?|apostles?|tribes?|loaves|fish(?:es)?|baskets?|coins?|talents?|denarii|pieces?|sheep|percent|%))/u;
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

// referenceFreeText, but a real book's title ("the Gospel of John") is allowed.
// Reserved for text that sits beside a verified structured reference naming that
// same book, where the title repeats a fact the server already established and
// cannot smuggle in a location. Every other rule still applies: no quotations,
// no chapter:verse, no "X chapter 3", no "the passage says", and an invented
// book such as "the book of Hezekiah" is still rejected. Search relevance notes
// use this because the reader's own first suggested question — "Where should I
// start reading the Bible?" — is answered almost entirely in book titles, and
// the strict rule failed all three attempts and showed a verification error.
export function referenceFreeTitledText(content: string): boolean {
  const clean = content.trim();
  return (
    clean.length > 0 &&
    !BARE_CHAPTER_VERSE_RE.test(clean) &&
    !MIDSENTENCE_NAME_NUMBER_RE.test(clean) &&
    !hasUnverifiedScriptureSyntax(clean, false, true)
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
  allowCanonicalBookTitles = false,
): boolean {
  return (
    DOUBLE_QUOTE_RE.test(content) ||
    CURLY_SINGLE_QUOTE_RE.test(content) ||
    STRAIGHT_SINGLE_QUOTE_RE.test(content) ||
    NAMED_REFERENCE_RE.test(content) ||
    GENERIC_CHAPTER_VERSE_RE.test(content) ||
    GENERIC_NAMED_CHAPTER_RE.test(content) ||
    (allowCanonicalBookTitles
      ? (FABRICATED_UNCANONICAL_BOOK_RE.test(content) ||
        TITLED_BOOK_ATTRIBUTION_RE.test(content))
      : FABRICATED_BOOK_RE.test(content)) ||
    SCRIPTURE_ATTRIBUTION_RE.test(content) ||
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

function copiesSourcePhrase(content: string, source: string): boolean {
  const contentWords = wordTokens(content).map((word) => word.normalized);
  const numberedLines = [
    ...source.matchAll(/(?:^|\n)\s*\d+\.\s*([^\n]+)/g),
  ].map((match) => match[1]);
  const sourceSegments = numberedLines.length > 0 ? numberedLines : [source];

  for (const segment of sourceSegments) {
    const sourceWords = wordTokens(segment).map((word) => word.normalized);
    const phraseWords = Math.min(SOURCE_COPY_MIN_WORDS, sourceWords.length);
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
  // "God is love") without claiming a quotation. Quotation marks, attribution,
  // and all named references are still rejected above; exact quotes remain
  // available only through the structured server-rendered Scripture path.
  return referenceFreeText(content);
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
): string | null {
  const parts = parseStructuredParts(content);
  if (!parts) return null;

  const byId = new Map(passages.map((passage) => [passage.id, passage]));
  const rendered: string[] = [];
  let scriptureParts = 0;

  for (const part of parts) {
    if (part.type === "text") {
      if (
        passages.some((passage) =>
          copiesSourcePhrase(part.text, passage.text)
        )
      ) {
        return null;
      }
      rendered.push(part.text);
      continue;
    }
    const passage = byId.get(part.passageId);
    if (!passage) return null;
    scriptureParts += 1;
    if (part.type === "citation") {
      rendered.push(passage.reference);
      continue;
    }
    const exact = exactSourceQuote(passage.text, part.quote);
    if (!exact) return null;
    rendered.push(`“${exact}” ${passage.reference}`);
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

function naturalTextChunkIsSafe(
  chunk: string,
  passages: VerifiedScripturePassage[],
): boolean {
  if (!chunk.trim()) return true;
  // Ask is allowed to interpret Scripture in ordinary language. Phrases such
  // as "Scripture does not promise an easy life" are commentary, not a claimed
  // quotation, so rejecting them makes otherwise natural answers fail closed.
  // Reserve only actual quote markers and Scripture-reference syntax for the
  // verified token path.
  if (
    DOUBLE_QUOTE_RE.test(chunk) ||
    CURLY_SINGLE_QUOTE_RE.test(chunk) ||
    STRAIGHT_SINGLE_QUOTE_RE.test(chunk) ||
    NAMED_REFERENCE_RE.test(chunk) ||
    GENERIC_CHAPTER_VERSE_RE.test(chunk) ||
    GENERIC_NAMED_CHAPTER_RE.test(chunk) ||
    FABRICATED_BOOK_RE.test(chunk) ||
    GENERIC_VERSE_NUMBER_RE.test(chunk) ||
    BARE_CHAPTER_VERSE_RE.test(chunk)
  ) {
    return false;
  }
  return !passages.some((passage) => copiesSourcePhrase(chunk, passage.text));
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
  NATURAL_SCRIPTURE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = NATURAL_SCRIPTURE_TOKEN_RE.exec(answer)) !== null) {
    const prose = answer.slice(cursor, match.index);
    if (!naturalTextChunkIsSafe(prose, passages)) return null;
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
  if (!naturalTextChunkIsSafe(tail, passages)) return null;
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
