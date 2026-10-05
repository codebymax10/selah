// api.bible splits styled words (the small-caps divine name, italics) into
// their own text nodes, and the bible-chapter parser joined nodes with a space:
// "the Lord ." / "the Lord ’s house" / "“ I am" / "from heaven’ ?”" /
// "“Christ” )". Undo exactly those joins.
// Mirrored in supabase/functions/bible-chapter/parse.ts — change together.
// Deliberately leaves "’ ”" (the publishers' nested-quote spacing), spaced
// em-dashes and printed ellipses (NLT's spaced ". . .", Eph 3:1) alone.
const ELLIPSIS = /(\s*\.(?:\s*\.){2,})/;

export function tidyScriptureSpacing(text: string): string {
  return text
    .split(ELLIPSIS)
    .map((part, index) => (index % 2 ? part : tidyRun(part)))
    .join('');
}

function tidyRun(text: string): string {
  return text
    .replace(/(\S)\s+([,.;:!?)])/g, '$1$2')
    .replace(/([A-Za-z.,;:!?])\s+([’”])/g, '$1$2')
    .replace(/([“‘(])\s+/g, '$1');
}
