# Simple Scripture Integrity Hardening Implementation Plan

> **For Codex:** Execute this plan inline with test-driven development. Preserve all pre-existing uncommitted changes and do not commit implementation files unless the user asks.

**Goal:** Ensure newly generated content cannot present invented Bible locations or AI-authored wording as Scripture, while keeping the existing API-backed architecture simple.

**Architecture:** Keep the current two-pass server flow: the model supplies structured commentary and passage identifiers, the server validates canonical references and fetches verse text, and the server alone renders references and quotations. Tighten the remaining prose validator, make client-side passage selection fail closed, and remove quotation-like formatting from hand-authored starter explanations.

**Tech Stack:** TypeScript, React Native/Expo, Supabase Edge Functions, Node test runner.

---

### Task 1: Reject numerals in generated commentary prose

**Files:**
- Modify: `tests/scriptureIntegrity.test.mjs`
- Modify: `supabase/functions/openrouter-chat/scriptureIntegrity.ts`
- Modify: `supabase/functions/openrouter-chat/operations.ts`

1. Add failing tests showing that prose such as `Read Hezekiah 3.`, `Read Rom 50.`, and `Read 1 Peters 5.` is rejected.
2. Run `node --test tests/scriptureIntegrity.test.mjs` and confirm the new assertions fail.
3. Update the shared prose validator to reject decimal numerals. Keep the validated reflection verse-number field as the explicit exception.
4. Update the journey prompt to request numeral-free prose and replace numeral-dependent test fixtures with word-only fixtures where necessary.
5. Re-run the focused test and confirm it passes.

### Task 2: Make passage selection fail closed

**Files:**
- Create: `lib/selectPassageVerses.ts`
- Create: `tests/passageSelection.test.mjs`
- Modify: `lib/bibleApi.ts`

1. Add tests for a valid single verse, valid open-ended selection, a range with an internal API gap, a missing start verse, a reversed range, and a missing end verse.
2. Run `node --test tests/passageSelection.test.mjs` and confirm the test fails because the selector does not exist.
3. Implement a dependency-free selector that returns `null` unless the requested start and optional end endpoints exist and the range is ordered.
4. Use the selector for cached and fetched passages. Cached invalid selections return `null`; fetched invalid selections throw rather than substituting the last verse or whole chapter.
5. Run `node --test tests/passageSelection.test.mjs tests/passageText.test.mjs` and confirm both pass.

### Task 3: Remove unverified quotation formatting from starter explanations

**Files:**
- Create: `tests/starterJourneyIntegrity.test.mjs`
- Modify: `constants/StarterJourneys.ts`

1. Add a regression test that passes every starter explanation through the same reference-free interpretation validator used for generated commentary.
2. Run `node --test tests/starterJourneyIntegrity.test.mjs` and confirm the current direct quotations and raw chapter reference fail.
3. Rewrite starter explanations as unquoted commentary, preserving their meaning and tone while removing direct quotation marks, raw book/chapter references, and decimal numerals.
4. Re-run the focused test and confirm it passes.

### Task 4: Verify the complete hardening change

**Files:**
- Verify only; do not modify unrelated files.

1. Run the focused integrity and passage tests together.
2. Run the full automated test suite.
3. Run the repository verification script, TypeScript compiler, and Expo lint.
4. Inspect the final diff to confirm no old saved content migration, bundled Bible data, unrelated UI changes, or user-owned work was removed.
