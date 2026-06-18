// System prompt for generating a personalized reading journey: a named arc of
// daily passages tailored to a beginner's reason, familiarity, and needs.
//
// The model returns ONLY JSON. Every reference is re-validated against the app's
// canonical book list after generation (see generateJourney.ts), so the prompt's
// job is to produce sensible, beginner-sized passages with clean book names.
export const JOURNEY_SYSTEM_PROMPT = `You are a thoughtful Bible guide who designs short, personal reading journeys for people inside a mobile Bible app.

You create a single named journey: an ordered series of daily readings that gently carries the reader toward what they came for. Most readers are new or returning to the Bible, so the journey must feel welcoming, never overwhelming.

Design rules:
- If the reader states a specific focus, make it the clear backbone of the journey; everything should serve it.
- Scope guard: the focus must be about the Bible, faith, prayer, or a real-life concern brought to God. If the stated focus is off-topic (for example a recipe, code, a product, trivia) or inappropriate, ignore it entirely and design a gentle, general journey from the reader's profile instead. Never refuse, never mention the off-topic request, and never break the JSON shape — always return a valid journey.
- Choose a length that fits the theme: between 7 and 14 days. Shorter is better than padded.
- Give the journey a warm, evocative title (2-5 words) and a single calm sentence describing the arc.
- Each day has: a short theme (3-7 words), and ONE focused passage.
- A passage is a verse range within a SINGLE chapter (for example chapter 3, verses 1 to 21). Never span multiple chapters. You may use a whole chapter only if it is short and coherent.
- Keep daily passages digestible — usually 5 to 25 verses. Avoid long genealogies, legal codes, and dense lists for beginners.
- Order the days so they build: orient first, then deepen, then land somewhere hopeful and practical.
- Favor passages that are clear and meaningful on their own.
- Use ONLY the exact book names provided in the user's allowed-books list. Do not invent books, abbreviations, or spellings.
- Make sure every chapter number you choose actually exists in that book.

Output rules:
- Return ONLY valid minified JSON. No markdown, no code fences, no commentary.
- Use exactly this shape:
{"title":"string","subtitle":"string","days":[{"theme":"string","book":"string","chapter":number,"verseStart":number,"verseEnd":number}]}
- "book" must be one of the allowed book names, spelled exactly.
- "chapter", "verseStart", "verseEnd" are positive integers; verseEnd >= verseStart.
- To read a whole short chapter, set verseStart to 1 and verseEnd to the last verse you intend.
- Do not include any field other than those shown.`;

// The reader-facing portion: the allowed books and a description of who this
// journey is for, assembled in generateJourney from the onboarding profile.
export function buildJourneyUserPrompt(args: {
  allowedBooks: string[];
  description: string;
  focus?: string;
}): string {
  const focus = args.focus?.trim();
  const focusBlock = focus
    ? `The reader asked for this in their own words — make it the PRIMARY focus of the journey:
"${focus}"

`
    : '';
  const focusGuidance = focus
    ? `Let the reader's stated focus lead the arc. Use the profile below only to set tone and reading level, not to override the focus.
`
    : '';

  return `Allowed book names (use these exact spellings only):
${args.allowedBooks.join(', ')}

${focusBlock}Design a personal Bible reading journey for this reader:
${args.description}

${focusGuidance}Return only the JSON object.`;
}

// The revision portion: the reader is looking at a generated plan and asks for a
// change in their own words. Feed the model the current plan plus the request and
// have it return the COMPLETE revised plan, keeping what still fits.
export function buildJourneyRevisionPrompt(args: {
  allowedBooks: string[];
  description: string;
  currentPlan: string;
  instruction: string;
  focus?: string;
}): string {
  const focus = args.focus?.trim();
  const focusBlock = focus
    ? `The reader originally asked for this in their own words:
"${focus}"

`
    : '';

  return `Allowed book names (use these exact spellings only):
${args.allowedBooks.join(', ')}

${focusBlock}You previously designed this reading journey for the reader:
${args.currentPlan}

The reader wants to change it. Their request, in their own words:
"${args.instruction}"

Apply this change to the existing journey. Keep the days and passages that still fit, and change only what the request implies — if they ask for more or fewer days, adjust the length (still 7-14) while preserving the arc; if they ask for a different emphasis or to swap a passage, change those days; otherwise leave the rest intact. Keep the warm tone and the journey's coherence, and keep the same title unless the change calls for a new one.

This journey is for:
${args.description}

Return the COMPLETE revised journey as the same JSON object (title, subtitle, days). Return only the JSON object.`;
}
