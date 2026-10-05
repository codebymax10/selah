// Verse text shown inside our own “…” — Home's verse card, feeling cards,
// Library, Ask's passages, notifications and the iOS widget (which adds the
// marks itself in Swift). Some verses carry their own quotation marks: Psalm
// 46:10 is one whole quotation, Matthew 11:28 opens a quote that closes in
// verse 30. Wrapped as-is they printed ““Be still…”” or an unbalanced
// “Then Jesus said, “Come…”. A verse that is exactly one quotation drops its
// own pair; any other has its double quotes turned to single ones, the usual
// quote-within-a-quote. Apostrophes are untouched.
export function verseForQuoting(text: string): string {
  const t = text.trim();
  const whollyQuoted = t.length > 2 && t.startsWith('“') && t.endsWith('”') && !/[“”]/.test(t.slice(1, -1));
  return (whollyQuoted ? t.slice(1, -1) : t).replace(/“/g, '‘').replace(/”/g, '’');
}

export function quoteVerse(text: string): string {
  return `“${verseForQuoting(text)}”`;
}
