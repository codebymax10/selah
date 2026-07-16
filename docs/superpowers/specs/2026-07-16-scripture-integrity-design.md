# Scripture Integrity Design

## Goal

Selah may use AI for interpretation, explanation, encouragement, reflection,
and prayer, but it must never allow model-authored text to be presented as a
Bible quotation or Bible reference without deterministic verification.

## Product invariant

Anything presented to the reader as Scripture must be app-owned:

- Bible book names, chapter numbers, verse numbers, and verse ranges come from
  canonical app data or a successfully retrieved Bible passage.
- Direct quotations come from retrieved Bible text, not model memory.
- Model-authored interpretation remains flexible prose.
- A response that cannot be verified fails closed. It is never displayed as a
  best-effort fallback.

## Feature modes

### Verified citation mode

Ask and Ask follow-ups receive verified passages identified as `P1`, `P2`, and
so on. The model returns structured parts:

- commentary text;
- a citation pointing to a supplied passage ID; or
- a quotation pointing to a supplied passage ID plus a requested contiguous
  phrase.

The server renders canonical references and exact quotation text. Commentary
parts may not contain Bible-reference syntax, quotation marks, Scripture
attribution language, or a copied phrase from the supplied passages, preventing
the model from bypassing the structured path. The final client response remains
a plain string, so Ask's UI, tone, inline links, history, and saved insights do
not change.

Passage chat uses the same structured mechanism with its one app-owned passage.

### Interpretation-only mode

Bible explanations, journey explanations, quick devotionals, quick prayers,
reflection closings, and standalone reflection questions may generate
interpretation or prayer language. Their outputs may not contain named Bible
references, direct quotation marks, Scripture-attribution language, or copied
phrases from the supplied passage. The source passage remains separately owned
and displayed by the app.

Guided reflection question turns may say `verse N`, but every named verse must
belong to the supplied numbered passage.

### Verified proposal mode

Bible Search may propose locations, but cards appear only after the app
retrieves the exact chapter and finds the exact verse.

Custom journeys may propose locations, but every book, chapter, starting verse,
and ending verse must be checked against retrieved chapter data before the
preview is accepted. Invalid days are rejected rather than clamped or silently
renamed.

## Server processing

`BuiltOperation` gains an optional response transformer. A transformer returns
the safe display string or rejects the candidate. Validators and transformers
are fail-closed: the runner retries up to its existing capped attempt count,
then returns a verification error if no candidate passes.

The Scripture helper:

1. parses the model's JSON;
2. validates exact part shapes and supplied passage IDs;
3. rejects raw references and quotation marks in commentary;
4. finds requested quotation words as a contiguous phrase in retrieved text;
5. copies the exact matching substring from that text; and
6. constructs the canonical visible reference itself.

## Error handling

Invalid model output receives automatic retries without charging the reader
again. If all attempts fail, the existing feature error UI shows a concise
verification failure and no answer is saved.

Previously saved answers remain readable, but impossible references are never
made tappable. New generated content is protected by the server contract.

## Testing

Regression coverage must prove:

- the exact `1 Peter 5:7` plus `Psalms 56:3` fusion cannot render
  `1 Peter 56:3`;
- unknown passage IDs, non-verbatim quotations, raw references, and raw quoted
  text are rejected;
- verified parts render canonical references and exact retrieved wording;
- validators fail closed after retries;
- interpretation-only operations reject references and quotation marks;
- guided reflection verse numbers must exist in the supplied passage; and
- custom journey verse bounds are verified before a journey is returned.
