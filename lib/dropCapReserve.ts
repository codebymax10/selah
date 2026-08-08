// Line-1 indent for the journey-day drop cap (app/journey/[day].tsx).
//
// The 46px initial is overlaid absolutely — an oversized inline glyph would force
// its line taller on iOS — and the body's first line clears it with a fixed-width
// spacer at the head of the passage's flex-wrap word row. Everything here comes
// from REAL Newsreader glyph metrics read out of the shipped TTF (fontTools:
// value ÷ unitsPerEm 2000), replacing the old per-letter advance estimates that
// overshot most letters by 2–6px and left a hole between the initial and the text.
//
// The eye measures the gap from the letter's INK edge (glyf xMax), not its
// advance — a serif cap's right side bearing doesn't count visually.

export const BODY_SIZE = 20; // must match styles.passage fontSize
export const VERSAL_SIZE = 46; // must match styles.versal fontSize
export const CAP_GAP = 3.5; // visual gap between the initial's ink and the text

// Right ink edge (xMax/em) of each possible initial in Newsreader Regular.
export const CAP_INK: Record<string, number> = {
  A: 0.716, B: 0.597, C: 0.6585, D: 0.7135, E: 0.602, F: 0.5695, G: 0.724,
  H: 0.7555, I: 0.294, J: 0.4145, K: 0.733, L: 0.5825, M: 0.95, N: 0.733,
  O: 0.7275, P: 0.582, Q: 0.739, R: 0.6415, S: 0.503, T: 0.647, U: 0.738,
  V: 0.694, W: 0.9655, X: 0.7175, Y: 0.6765, Z: 0.602,
  '0': 0.5295, '1': 0.501, '2': 0.5145, '3': 0.4935, '4': 0.554,
  '5': 0.508, '6': 0.514, '7': 0.5235, '8': 0.5105, '9': 0.501,
};
const CAP_INK_DEFAULT = 0.72; // accented / anything unmapped

// Advance (em) of leading punctuation rendered before the initial at body size.
export const LEAD_EM: Record<string, number> = {
  '“': 0.4105, '"': 0.3535, '‘': 0.2355, '’': 0.237, "'": 0.1985,
};
const LEAD_EM_DEFAULT = 0.41;

// Width (px) line 1 must leave clear for the overlaid initial (+ any leading
// punctuation): lead + ink + CAP_GAP.
export function capReservePx(lead: string, char: string): number {
  const ink = (CAP_INK[char.toUpperCase()] ?? CAP_INK_DEFAULT) * VERSAL_SIZE;
  const leadPx = [...lead].reduce((w, c) => w + (LEAD_EM[c] ?? LEAD_EM_DEFAULT) * BODY_SIZE, 0);
  return leadPx + ink + CAP_GAP;
}
