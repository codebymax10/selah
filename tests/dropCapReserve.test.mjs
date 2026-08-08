import assert from 'node:assert/strict';
import test from 'node:test';

import {
  capReservePx,
  CAP_GAP,
  BODY_SIZE,
  VERSAL_SIZE,
  CAP_INK,
  LEAD_EM,
} from '../lib/dropCapReserve.ts';

// Regression guard for the journey-day drop cap sitting too far from the text that
// follows it. The old reserve rounded estimated ADVANCE ratios up to whole 5px
// spaces, which overshot most letters ("B" got a 9px hole where a word space is
// 4.6px). The reserve must now land the visual gap — measured from the letter's
// ink edge (xMax), where the eye measures it — at exactly CAP_GAP for EVERY
// letter. The reserve is now expressed directly in pixels and consumed as a
// fixed-width spacer, so no font-space approximation is involved.

test('gap from the initial\'s ink edge is exactly CAP_GAP for every letter', () => {
  for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    const indent = capReservePx('', char);
    const inkEnd = CAP_INK[char] * VERSAL_SIZE;
    assert.ok(
      Math.abs(indent - inkEnd - CAP_GAP) < 0.01,
      `${char}: indent ${indent.toFixed(2)} - ink ${inkEnd.toFixed(2)} should equal ${CAP_GAP}`,
    );
  }
});

test('every mapped initial produces a positive finite reserve', () => {
  for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const reserve = capReservePx('', char);
    assert.ok(Number.isFinite(reserve) && reserve > CAP_GAP, `${char}: invalid reserve ${reserve}`);
  }
});

test('leading punctuation (opening quote) shifts the reserve by its own advance', () => {
  const bare = capReservePx('', 'B');
  const quoted = capReservePx('“', 'B');
  const shift = quoted - bare;
  assert.ok(
    Math.abs(shift - LEAD_EM['“'] * BODY_SIZE) < 0.01,
    `quote should add its advance (${LEAD_EM['“'] * BODY_SIZE}px), added ${shift.toFixed(2)}`,
  );
});

test('unmapped initials fall back without collapsing the reserve', () => {
  assert.ok(capReservePx('', 'Á') > 20, 'accented cap still reserves a cap-sized indent');
});
