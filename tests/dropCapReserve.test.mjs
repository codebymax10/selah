import assert from 'node:assert/strict';
import test from 'node:test';

import {
  capReserve,
  CAP_GAP,
  BODY_SIZE,
  VERSAL_SIZE,
  SPACE_EM,
  CAP_INK,
  LEAD_EM,
} from '../lib/dropCapReserve.ts';

// Regression guard for the journey-day drop cap sitting too far from the text that
// follows it. The old reserve rounded estimated ADVANCE ratios up to whole 5px
// spaces, which overshot most letters ("B" got a 9px hole where a word space is
// 4.6px). The reserve must now land the visual gap — measured from the letter's
// ink edge (xMax), where the eye measures it — at exactly CAP_GAP for EVERY
// letter, by trimming the space run's fontSize instead of rounding up.

const spaceWidth = (count, fontSize) => count * SPACE_EM * fontSize;

test('gap from the initial\'s ink edge is exactly CAP_GAP for every letter', () => {
  for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    const { count, fontSize } = capReserve('', char);
    const indent = spaceWidth(count, fontSize);
    const inkEnd = CAP_INK[char] * VERSAL_SIZE;
    assert.ok(
      Math.abs(indent - inkEnd - CAP_GAP) < 0.01,
      `${char}: indent ${indent.toFixed(2)} - ink ${inkEnd.toFixed(2)} should equal ${CAP_GAP}`,
    );
  }
});

test('the trimmed space run never exceeds the body font size', () => {
  // A run at MORE than the body size would inflate line 1's height (lineHeight is
  // a floor on iOS) — the exact bug the overlay exists to avoid.
  for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const { count, fontSize } = capReserve('', char);
    assert.ok(fontSize <= BODY_SIZE, `${char}: fontSize ${fontSize} > ${BODY_SIZE}`);
    assert.ok(fontSize > 0 && count >= 1);
  }
});

test('leading punctuation (opening quote) shifts the reserve by its own advance', () => {
  const bare = capReserve('', 'B');
  const quoted = capReserve('“', 'B');
  const shift = spaceWidth(quoted.count, quoted.fontSize) - spaceWidth(bare.count, bare.fontSize);
  assert.ok(
    Math.abs(shift - LEAD_EM['“'] * BODY_SIZE) < 0.01,
    `quote should add its advance (${LEAD_EM['“'] * BODY_SIZE}px), added ${shift.toFixed(2)}`,
  );
});

test('unmapped initials fall back without collapsing the reserve', () => {
  const { count, fontSize } = capReserve('', 'Á');
  assert.ok(spaceWidth(count, fontSize) > 20, 'accented cap still reserves a cap-sized indent');
});
