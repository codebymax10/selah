import type { CurrentNeed, ExperienceLevel, JoinReason } from '@/lib/useOnboardingProfile';

// In-progress onboarding answers. Persisted on every change so a force-close
// (or an OS kill) before the sign-in / guest tap resumes where the reader
// left off instead of restarting the questions. Pre-auth, so the key is
// unscoped; cleared once onboarding completes or the profile is wiped.
export const ONBOARDING_DRAFT_KEY = 'selah_onboarding_draft_v1';

export const VALID_REASONS: JoinReason[] = ['understand', 'closer', 'habit', 'guidance', 'deeper', 'other'];
export const VALID_EXPERIENCE: ExperienceLevel[] = ['new', 'some', 'regularly'];
export const VALID_NEEDS: CurrentNeed[] = [
  'explanations',
  'verses',
  'reading_path',
  'reflection',
  'prayer',
  'consistency',
  'answers',
  'other',
];

// Still valid in saved profiles but no longer offered: an in-progress draft
// drops them, or they would count toward the three as an invisible choice.
const RETIRED_NEEDS: CurrentNeed[] = ['reflection', 'prayer'];

// Steps: 0 welcome · 1 reason · 2 needs · 3 name · 4 familiarity · 5 personalize · 6 ready
const FIRST_ANSWER_STEP = 1;
const LAST_RESUMABLE_STEP = 5;
export const NEEDS_MAX = 3;

export type OnboardingDraft = {
  version: 1;
  step: number;
  name: string;
  reason: JoinReason | null;
  needs: CurrentNeed[];
  experience: ExperienceLevel | null;
  customReason: string;
  customNeed: string;
  readingChoice: 'read' | 'explore';
  updatedAt: number;
};

export function normalizeOnboardingDraft(value: unknown): OnboardingDraft | null {
  if (!value || typeof value !== 'object') return null;
  const d = value as Partial<OnboardingDraft>;
  if (d.version !== 1 || typeof d.step !== 'number' || !Number.isFinite(d.step)) return null;
  const needs = Array.isArray(d.needs)
    ? d.needs
        .filter((n): n is CurrentNeed => VALID_NEEDS.includes(n as CurrentNeed) && !RETIRED_NEEDS.includes(n as CurrentNeed))
        .slice(0, NEEDS_MAX)
    : [];
  return {
    version: 1,
    step: Math.max(0, Math.min(LAST_RESUMABLE_STEP, Math.floor(d.step))),
    name: typeof d.name === 'string' ? d.name : '',
    reason: VALID_REASONS.includes(d.reason as JoinReason) ? (d.reason as JoinReason) : null,
    needs,
    experience: VALID_EXPERIENCE.includes(d.experience as ExperienceLevel)
      ? (d.experience as ExperienceLevel)
      : null,
    customReason: typeof d.customReason === 'string' ? d.customReason : '',
    customNeed: typeof d.customNeed === 'string' ? d.customNeed : '',
    readingChoice: d.readingChoice === 'explore' ? 'explore' : 'read',
    updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : 0,
  };
}

// Whether the answers gathered so far let the reader leave `step`.
export function stepAnswered(draft: OnboardingDraft, step: number): boolean {
  if (step === 1) {
    return draft.reason === 'other' ? draft.customReason.trim().length > 0 : draft.reason !== null;
  }
  if (step === 2) {
    if (draft.needs.length === 0) return false;
    return draft.needs.includes('other') ? draft.customNeed.trim().length > 0 : true;
  }
  if (step === 3) return draft.name.trim().length >= 2;
  if (step === 4) return draft.experience !== null;
  return true;
}

// Where to land on relaunch: the saved step, but never past the first
// question that still lacks an answer (a partially-written draft, an edited
// value list). `null` = nothing worth resuming, start from Welcome.
export function draftResumeStep(draft: OnboardingDraft | null): number | null {
  if (!draft || draft.step < FIRST_ANSWER_STEP) return null;
  let step = FIRST_ANSWER_STEP;
  while (step < draft.step && stepAnswered(draft, step)) step += 1;
  return step;
}
