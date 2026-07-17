# Simple Scripture Integrity Design

## Goal

New AI content must never present a fabricated Bible location or model-authored
wording as Scripture. Keep the current server-owned verification architecture
and close the remaining fail-open paths without adding a new parser or data
system.

Previously saved AI answers are intentionally unchanged.

## Invariants

- The AI may propose Scripture coordinates, but it is never authoritative for
  book names, chapter numbers, verse numbers, references, or verse wording.
- The server checks books and chapter bounds against the canonical 66-book map.
- Requested verses and range endpoints must exist in a chapter retrieved from
  the configured Bible provider.
- Visible Scripture quotations and references are rendered from verified
  passages by the server.
- Invalid Scripture never gets clamped, repaired, renamed, or replaced with a
  nearby verse. The operation retries and then fails closed.
- AI interpretation remains clearly separate prose. It may not contain raw
  quotation marks, written Bible references, or decimal numerals; references
  use structured passage IDs instead.

## Existing Architecture to Keep

The existing two-stage flow remains the source of truth:

1. Bible Search or journey generation proposes structured coordinates.
2. The canonical resolver validates the book and chapter, retrieves the
   chapter, and verifies the requested verse selection.
3. Verified passages are assigned IDs such as `P1`.
4. The model writes commentary and selects passage IDs.
5. The server copies exact quotation wording and constructs the visible
   reference from the verified passage.
6. A rejected candidate may retry at most three times. If none passes, no AI
   content is displayed or saved.

The client remains defense in depth, not a trust boundary.

## Targeted Changes

### Conservative AI prose rule

Generated interpretation and structured commentary must not contain decimal
numerals. These surfaces do not need model-written numbers because Scripture
locations are represented by passage IDs and reflection verse numbers already
have their own dedicated validator. This single rule blocks bare fabrications
such as `Hezekiah 3`, `Rom 50`, and `1 Peters 5` without expanding the reference
regex collection.

Guided reflection questions remain the only exception. Their `verse N` or
`verses N-M` syntax continues to be checked against the actual numbered passage.

### Exact client passage selection

Client passage selection must return no cached selection or throw from an
asynchronous fetch when:

- the start or end is not a positive integer;
- the end precedes the start; or
- either requested endpoint does not exist in the retrieved chapter.

Valid ranges may still span a translation-specific omitted internal verse when
both endpoints exist. No path may fall back to the final verse or the whole
chapter.

### Pre-authored starter explanations

Starter explanations remain hand-authored and offline. Remove direct quotation
formatting from them and express the teaching as unquoted commentary. Add a
static regression test that rejects straight or curly quotation marks and raw
book/chapter reference syntax in every starter explanation.

This does not attempt to validate licensed translation wording at build time;
it avoids presenting the starter commentary as verbatim Scripture at all. The
actual passage above it continues to come from the Bible provider.

## Error Handling

- Invalid model proposals consume a retry, not an unverified display fallback.
- Invalid live passage selections show the existing passage-loading error.
- Provider failures remain ordinary retryable loading errors.
- Existing saved AI answers and conversations remain readable and unchanged.

## Testing

Regression tests must prove:

- `Romans 50`, `Hezekiah 3`, `Rom 50`, and `1 Peters 5` cannot pass generated
  prose validation;
- a valid structured passage ID still renders the exact retrieved quotation and
  canonical reference;
- an out-of-range verse returns no cached passage and causes an asynchronous
  passage fetch to reject;
- a reversed range fails rather than being repaired;
- a valid range with an omitted internal verse remains accepted;
- every starter explanation is free of direct quotation formatting and raw
  Bible references; and
- the full test suite, AI security contract, TypeScript check, lint, and diff
  check pass.

## Non-goals

- Rewriting or deleting previously saved AI answers.
- Proving every theological interpretation true with deterministic code.
- Bundling a full Bible dataset or replacing the existing providers.
- Adding another general-purpose Scripture-reference parser.
