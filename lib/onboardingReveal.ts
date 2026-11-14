import type { CurrentNeed, ExperienceLevel, JoinReason } from '@/lib/useOnboardingProfile';

// Onboarding step 5: say back what the reader told us, then what Selah does
// about it, so the link is plain ("You want to understand the Bible, and
// you're just starting out. So you'll start with Mark…"). The reader's own
// answers are marked `em` and set a weight heavier. Local only: nothing here is sent
// anywhere, so a custom answer can be quoted back.

export type RevealSegment = { text: string; em?: boolean };

const REASON_ECHO: Record<Exclude<JoinReason, 'other'>, string> = {
  understand: 'understand the Bible',
  closer: 'grow closer to God',
  habit: 'build a daily habit',
  guidance: 'find guidance',
  deeper: 'go deeper in your faith',
};

const EXPERIENCE_ECHO: Record<ExperienceLevel, string> = {
  new: 'you’re just starting out',
  some: 'you’ve read a little before',
  regularly: 'you know the basics',
};

// What Selah will do about each need, short enough to sit in one sentence.
const NEED_PROMISE: Partial<Record<CurrentNeed, string>> = {
  explanations: 'explain each chapter simply',
  verses: 'find verses for what you’re facing',
  reading_path: 'give you one short reading a day',
  consistency: 'nudge you to keep going',
  answers: 'answer your questions from the Bible',
  prayer: 'help you pray in ordinary words', // no longer offered; older drafts
  other: 'keep that in mind',
};

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Two short lines: what you told us (your words a weight heavier), then what Selah
// will do. Each need shows up once, as its promise, so it never reads as a
// wall of text.
export function revealParagraphs(a: {
  reason: JoinReason;
  customReason?: string;
  experience: ExperienceLevel;
  needs: CurrentNeed[];
  customNeed?: string;
}): RevealSegment[][] {
  const custom = a.customReason?.trim();
  const first: RevealSegment[] = [{ text: capitalize(EXPERIENCE_ECHO[a.experience]), em: true }];
  if (a.reason !== 'other') first.push({ text: ' and want to ' }, { text: REASON_ECHO[a.reason], em: true });
  else if (custom) first.push({ text: ' and came here for ' }, { text: `“${custom}”`, em: true });
  first.push({ text: '.' });

  const promises = a.needs
    .filter(n => NEED_PROMISE[n] && (n !== 'other' || a.customNeed?.trim()))
    .map(n => NEED_PROMISE[n]!);
  if (!promises.length) return [first];
  const list = promises.length === 1
    ? promises[0]
    : `${promises.slice(0, -1).join(', ')} and ${promises[promises.length - 1]}`;
  return [first, [{ text: `So Selah will ${list}.` }]];
}
