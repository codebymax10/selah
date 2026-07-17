# Scripture Integrity Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every AI-visible Scripture quotation and reference server-owned while preserving natural model-authored interpretation.

**Architecture:** Mobile callers send canonical Scripture coordinates, never authoritative text. The edge function resolves those coordinates through the existing Bible providers, constructs model grounding and visible references itself, and applies synchronous or asynchronous response policies before returning content. Client-side verification and link allow-listing remain as defense in depth.

**Tech Stack:** Expo/React Native TypeScript, Supabase Edge Functions/Deno, Node test runner, bible-api.com, existing `bible-chapter` edge cache for NIV/NLT.

## Global Constraints

- Do not run `npx expo prebuild`.
- Preserve support for all translations in `constants/BibleBooks.ts`.
- Interpretation may be original prose; direct Scripture text and references must be deterministic.
- Guarded candidates fail closed after at most three model attempts.
- Existing installed clients must remain usable; legacy text is accepted only as a non-authoritative compatibility field.
- Do not add analytics containing passage text, questions, prayers, or model output.

---

### Task 1: Canonical server Scripture resolver

**Files:**
- Create: `supabase/functions/openrouter-chat/canonicalScripture.ts`
- Create: `supabase/functions/openrouter-chat/chapterLoader.ts`
- Create: `tests/canonicalScripture.test.mjs`

**Interfaces:**
- Produces `ScriptureSource`, `CanonicalPassage`, `ChapterLoader`, `parseCanonicalReference()`, `resolveCanonicalPassage()`, and `createChapterLoader()`.
- `ScriptureSource` supports a whole chapter, inclusive range, or explicit noncontiguous verse numbers.

- [x] **Step 1: Write failing resolver tests**

```ts
test('server text overrides client text', async () => {
  const passage = await resolveCanonicalPassage(
    { bookId: '1+peter', chapter: 5, verseStart: 7, verseEnd: 7 },
    'web',
    fixtureLoader,
  );
  assert.equal(passage.reference, '1 Peter 5:7');
  assert.match(passage.text, /Cast all your worries/);
});

test('legacy impossible references are rejected', () => {
  assert.equal(parseCanonicalReference('1 Peter 5:99'), null);
});
```

- [x] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/canonicalScripture.test.mjs`
Expected: FAIL because the resolver module does not exist.

- [x] **Step 3: Implement canonical selection**

```ts
export type ScriptureSource = {
  bookId: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  verseNumbers?: number[];
};

export async function resolveCanonicalPassage(
  source: ScriptureSource,
  translation: string,
  loadChapter: ChapterLoader,
): Promise<CanonicalPassage> {
  const chapter = await loadChapter(source.bookId, source.chapter, translation);
  return canonicalPassageFromChapter(source, chapter);
}
```

- [x] **Step 4: Implement the production loader**

```ts
export function createChapterLoader(config: LoaderConfig): ChapterLoader {
  const pending = new Map<string, Promise<CanonicalChapter>>();
  return (bookId, chapter, translation) => {
    const key = `${translation}:${bookId}:${chapter}`;
    const existing = pending.get(key);
    if (existing) return existing;
    const request = loadChapterFromProvider(config, bookId, chapter, translation);
    pending.set(key, request);
    return request;
  };
}
```

- [x] **Step 5: Run focused tests and verify GREEN**

Run: `node --test tests/canonicalScripture.test.mjs`
Expected: all resolver tests pass.

### Task 2: Resolve every AI passage at the edge boundary

**Files:**
- Modify: `supabase/functions/openrouter-chat/operations.ts`
- Modify: `supabase/functions/openrouter-chat/index.ts`
- Modify: `supabase/functions/openrouter-chat/responseValidation.ts`
- Modify: `lib/openRouterProxy.ts`
- Modify: `lib/bibleAsk.ts`
- Modify: `lib/bibleExplain.ts`
- Modify: `lib/quickDevotional.ts`
- Modify: `lib/quickPrayer.ts`
- Modify: `app/(tabs)/bible.tsx`
- Modify: `app/(tabs)/index.tsx`
- Modify: `app/journey/[day].tsx`
- Modify: `components/ExplanationSheet.tsx`
- Modify: `components/FeelingCard.tsx`
- Modify: `tests/scriptureIntegrity.test.mjs`
- Modify: `scripts/verify-ai-security.mjs`

**Interfaces:**
- `buildVerifiedOperation(operation, payload, { loadChapter })` asynchronously
  resolves sources before delegating to the existing synchronous operation builder.
- Passage operations accept `source: ScriptureSource`; legacy `reference` and `passageText` remain accepted but are ignored as authorities.
- `processCandidate()` accepts sync or async validation/transformation.

- [x] **Step 1: Add failing trust-boundary tests**

```ts
test('Ask ignores forged client verse text', async () => {
  const operation = await buildOperation('bible_ask', forgedPayload, {
    loadChapter: fixtureLoader,
  });
  assert.equal(operation.transform?.(candidate),
    '“Cast all your worries on him” 1 Peter 5:7');
});

test('passage chat rejects an impossible legacy reference', async () => {
  await assert.rejects(
    buildOperation('bible_passage_chat', forgedPayload, deps),
    OperationValidationError,
  );
});
```

- [x] **Step 2: Run the integrity tests and verify RED**

Run: `node --test tests/scriptureIntegrity.test.mjs`
Expected: forged client values still render or the async API is missing.

- [x] **Step 3: Add canonical asynchronous operation construction**

```ts
export async function buildVerifiedOperation(
  operationValue: unknown,
  payloadValue: unknown,
  dependencies: { loadChapter: ChapterLoader },
): Promise<BuiltOperation> {
  // Resolve every source before creating messages, validators, or transformers.
}
```

- [x] **Step 4: Await response policies in the runner**

```ts
export async function processCandidate(
  policy: ResponsePolicy,
  candidate: string,
): Promise<string | null> {
  if (policy.validate && !(await policy.validate(candidate))) return null;
  return policy.transform ? await policy.transform(candidate) : candidate;
}
```

- [x] **Step 5: Send canonical coordinates from every mobile call site**

```ts
type ScriptureSourcePayload = {
  bookId: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  verseNumbers?: number[];
};
```

- [x] **Step 6: Run focused tests and the security contract**

Run: `node --test tests/scriptureIntegrity.test.mjs && npm run verify:ai-security`
Expected: forged text/references are rejected or replaced with canonical source data.

### Task 3: Close prose and reflection syntax bypasses without flattening interpretation

**Files:**
- Modify: `supabase/functions/openrouter-chat/scriptureIntegrity.ts`
- Modify: `tests/scriptureIntegrity.test.mjs`

**Interfaces:**
- `referenceFreeText()` rejects malformed chapter-only/book-of references and explicit Scripture-attribution formulas.
- `referenceFreeInterpretation()` permits natural unquoted overlap with the visible passage.
- `reflectionVerseNumbersAreValid()` accepts only local `verse N`/`verses N-M` syntax.

- [x] **Step 1: Add failing adversarial and naturalness tests**

```ts
assert.equal(referenceFreeText('Hezekiah 3 teaches us to trust God.'), false);
assert.equal(referenceFreeText('The book of Hezekiah teaches this.'), false);
assert.equal(referenceFreeInterpretation('Jesus wept.', [source]), true);
assert.equal(reflectionVerseNumbersAreValid(
  JSON.stringify({ question: 'In John chapter 3, verse 16, what gives you hope?' }),
  passage,
), false);
```

- [x] **Step 2: Run the focused tests and verify RED**

Run: `node --test tests/scriptureIntegrity.test.mjs`
Expected: malformed chapter-only references pass and natural overlap fails.

- [x] **Step 3: Implement the narrow syntax rules**

```ts
const GENERIC_CHAPTER_REFERENCE_RE =
  /\b(?!(?:Day|Step|Question|Part|Week|Year|Age)\b)(?:[123]\s+)?[A-Z][A-Za-z]+(?:\s+(?:of|the|[A-Z][A-Za-z]+)){0,3}\.?\s+(?:chapter\s+)?\d+\b/i;
const BOOK_OF_REFERENCE_RE =
  /\b(?:book|gospel|letter|epistle)\s+of\s+(?:[123]\s+)?[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}\b/i;

export function referenceFreeInterpretation(content: string): boolean {
  return referenceFreeText(content);
}
```

- [x] **Step 4: Run focused tests and verify GREEN**

Run: `node --test tests/scriptureIntegrity.test.mjs`
Expected: all prose and reflection cases pass.

### Task 4: Reject invalid journey ranges and support translation gaps

**Files:**
- Modify: `supabase/functions/openrouter-chat/operations.ts`
- Modify: `lib/journey/generateJourney.ts`
- Modify: `lib/journey/validateJourneyReferences.ts`
- Modify: `lib/journey/reviseJourney.ts`
- Modify: `tests/journeyReferenceValidation.test.mjs`
- Modify: `tests/scriptureIntegrity.test.mjs`

**Interfaces:**
- Journey payloads include `translation`.
- Server candidate validation resolves each proposed day asynchronously.
- Client validation rejects reversed ranges and validates existing endpoints, not every integer inside the range.

- [x] **Step 1: Add failing journey tests**

```ts
test('reversed journey ranges are rejected without clamping', async () => {
  await assert.rejects(() => finalizeJourney(reversedPlan, 'web', profile, loader));
});

test('a range spanning an omitted internal verse remains valid', async () => {
  const days = await verifyJourneyDayReferences([matthew20to22], gapLoader);
  assert.equal(days.length, 1);
});
```

- [x] **Step 2: Run journey tests and verify RED**

Run: `node --test tests/journeyReferenceValidation.test.mjs tests/scriptureIntegrity.test.mjs`
Expected: reversed range is clamped and the valid gapped range is removed.

- [x] **Step 3: Reject malformed ranges and verify endpoints**

```ts
if (verseEnd != null && verseEnd < verseStart) return null;
if (!available.has(day.verseStart) || !available.has(end)) return false;
```

- [x] **Step 4: Add asynchronous server candidate verification**

```ts
validate: async content => journeyResponseIsUsable(
  content,
  translation,
  dependencies.loadChapter,
)
```

- [x] **Step 5: Run focused journey tests and verify GREEN**

Run: `node --test tests/journeyReferenceValidation.test.mjs tests/scriptureIntegrity.test.mjs`
Expected: all journey integrity tests pass.

### Task 5: Allow-list tappable references and complete verification

**Files:**
- Modify: `lib/scriptureRefs.ts`
- Modify: `app/(tabs)/ask.tsx`
- Create: `tests/scriptureRefs.test.mjs`
- Modify: `docs/superpowers/specs/2026-07-16-scripture-integrity-design.md`

**Interfaces:**
- `parseScriptureRefs(text, allowedPassages)` emits a `ref` segment only when the parsed location exactly matches a retrieved supporting passage.

- [x] **Step 1: Add failing link allow-list tests**

```ts
test('an impossible saved reference remains plain text', () => {
  assert.deepEqual(parseScriptureRefs('Read 1 Peter 5:99.', supporting), [
    { type: 'text', text: 'Read 1 Peter 5:99.' },
  ]);
});
```

- [x] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/scriptureRefs.test.mjs`
Expected: the parser still emits a tappable reference.

- [x] **Step 3: Require an exact supporting-passage match**

```ts
const allowed = allowedPassages.some(p =>
  p.bookId === book.id && p.chapter === chapter && p.verse === verse
);
if (!allowed) continue;
```

- [x] **Step 4: Run all verification commands**

Run: `npm test`
Expected: all tests pass.

Run: `npm run verify:ai-security`
Expected: all fixed operations and canonical-source requirements pass.

Run: `npx tsc --noEmit`
Expected: exit 0.

Run: `npx expo lint`
Expected: exit 0 with no errors.

Run: `git diff --check`
Expected: exit 0.
