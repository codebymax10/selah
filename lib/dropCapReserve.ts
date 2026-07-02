// Line-1 indent for the journey-day drop cap (app/journey/[day].tsx).
//
// The 46px initial is overlaid absolutely — an oversized inline glyph would force
// its line taller on iOS — and the body's first line clears it with a run of
// leading spaces. Everything here comes from REAL Newsreader glyph metrics read
// out of the shipped TTF (fontTools: value ÷ unitsPerEm 2000), replacing the old
// per-letter advance estimates that overshot most letters by 2–6px and left a
// hole between the initial and the text.
//
// Two details make the gap land exactly:
// - The eye measures the gap from the letter's INK edge (glyf xMax), not its
//   advance — a serif cap's right side bearing doesn't count visually.
// - Whole body-size spaces only move in ~4.6px steps, so the run is rendered at
//   a slightly trimmed fontSize that makes its total width exact. Trimmed-only
//   (never enlarged), so it can't inflate line 1's height.

export const BODY_SIZE = 20; // must match styles.passage fontSize
export const VERSAL_SIZE = 46; // must match styles.versal fontSize
export const CAP_GAP = 3.5; // visual gap between the initial's ink and the text
export const SPACE_EM = 0.229; // advance of U+0020 in Newsreader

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

// The space run that reserves line-1 room for the overlaid initial: `count`
// spaces at `fontSize`, whose total width is exactly lead + ink + CAP_GAP.
export function capReserve(lead: string, char: string): { count: number; fontSize: number } {
  const ink = (CAP_INK[char.toUpperCase()] ?? CAP_INK_DEFAULT) * VERSAL_SIZE;
  const leadPx = [...lead].reduce((w, c) => w + (LEAD_EM[c] ?? LEAD_EM_DEFAULT) * BODY_SIZE, 0);
  const target = leadPx + ink + CAP_GAP;
  const count = Math.max(1, Math.ceil(target / (SPACE_EM * BODY_SIZE)));
  return { count, fontSize: target / (count * SPACE_EM) };
}
