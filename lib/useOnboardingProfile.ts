import { useLocalDataOwner } from '@/lib/useLocalDataOwner';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { notifyLocalData, subscribeLocalData } from '@/lib/localDataStore';
import { setPersonProperties } from '@/lib/analytics';
import { useAuth } from '@/lib/AuthContext';
import {
  scopedStorageKey,
  captureLocalDataOwner,
  setOnboardingCompletionPending,
  setOnboardingCompleted,
} from '@/lib/localDataScope';
import {
  ONBOARDING_DRAFT_KEY,
  VALID_EXPERIENCE,
  VALID_NEEDS,
  VALID_REASONS,
  normalizeOnboardingDraft,
  type OnboardingDraft,
} from '@/lib/onboardingDraft';

export type JoinReason = 'understand' | 'closer' | 'habit' | 'guidance' | 'deeper' | 'other';
export type ExperienceLevel = 'new' | 'some' | 'regularly';
export type CurrentNeed =
  | 'explanations'
  | 'verses'
  | 'reading_path'
  | 'reflection' // retired Sep 2026 — kept so older profiles still parse
  | 'prayer' // replaced by 'consistency' Nov 2026 — kept so older profiles still parse
  | 'consistency'
  | 'answers'
  | 'other';

export type OnboardingProfile = {
  version: 2;
  completed: boolean;
  name: string;
  reason: JoinReason;
  experience: ExperienceLevel;
  needs: CurrentNeed[];
  customReason?: string;
  customNeed?: string;
  completedAt: number;
};

export const ONBOARDING_PROFILE_KEY = 'selah_onboarding_profile_v2';
const CUSTOM_MAX = 120;

type OnboardingProfileInput = Omit<
  OnboardingProfile,
  'version' | 'completed' | 'completedAt'
>;

export const REASON_LABELS: Record<JoinReason, string> = {
  understand: 'Understand the Bible',
  closer: 'Grow closer to God',
  habit: 'Build a habit',
  guidance: 'Find guidance',
  deeper: 'Go deeper',
  other: 'Something else',
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  new: "I'm just starting",
  some: "I've read a little before",
  regularly: 'I know the basics',
};

export const NEED_LABELS: Record<CurrentNeed, string> = {
  explanations: 'Simple explanations',
  verses: 'Relevant verses',
  reading_path: 'A daily reading path',
  reflection: 'Reflection questions',
  prayer: 'Help with prayer',
  consistency: 'Help staying consistent',
  answers: 'Faith answers',
  other: 'Something else',
};

// Display helpers that fall back to the user's own words for an "other" answer.
export function reasonLabel(p: OnboardingProfile): string {
  return p.reason === 'other' && p.customReason ? p.customReason : REASON_LABELS[p.reason];
}
export function needLabels(p: OnboardingProfile): string[] {
  return p.needs.map(n => (n === 'other' && p.customNeed ? p.customNeed : NEED_LABELS[n]));
}

function cleanCustom(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().slice(0, CUSTOM_MAX);
  return trimmed.length ? trimmed : undefined;
}

function normalizeProfile(value: unknown): OnboardingProfile | null {
  if (!value || typeof value !== 'object') return null;
  const profile = value as Partial<OnboardingProfile>;
  const needs = Array.isArray(profile.needs)
    ? profile.needs.filter((item): item is CurrentNeed => VALID_NEEDS.includes(item as CurrentNeed))
    : [];

  if (
    profile.version !== 2 ||
    profile.completed !== true ||
    typeof profile.name !== 'string' ||
    !profile.name.trim() ||
    !VALID_REASONS.includes(profile.reason as JoinReason) ||
    !VALID_EXPERIENCE.includes(profile.experience as ExperienceLevel) ||
    needs.length === 0 ||
    typeof profile.completedAt !== 'number'
  ) {
    return null;
  }

  return {
    version: 2,
    completed: true,
    name: profile.name.trim(),
    reason: profile.reason as JoinReason,
    experience: profile.experience as ExperienceLevel,
    needs,
    customReason: cleanCustom(profile.customReason),
    customNeed: cleanCustom(profile.customNeed),
    completedAt: profile.completedAt,
  };
}

export async function readOnboardingProfile(): Promise<OnboardingProfile | null> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(ONBOARDING_PROFILE_KEY));
    if (!raw) return null;
    return normalizeProfile(JSON.parse(raw));
  } catch {
    return null;
  }
}

function buildOnboardingProfile(profile: OnboardingProfileInput): OnboardingProfile {
  const next: OnboardingProfile = {
    ...profile,
    name: profile.name.trim(),
    needs: profile.needs.slice(0, 3),
    customReason: cleanCustom(profile.customReason),
    customNeed: cleanCustom(profile.customNeed),
    version: 2,
    completed: true,
    completedAt: Date.now(),
  };

  return next;
}

export async function saveOnboardingProfile(profile: OnboardingProfileInput) {
  const next = buildOnboardingProfile(profile);

  await Promise.all([
    AsyncStorage.setItem(scopedStorageKey(ONBOARDING_PROFILE_KEY), JSON.stringify(next)),
    setOnboardingCompleted(true),
  ]);
  // Keep the PostHog person's display name current (e.g. Account-screen rename).
  if (next.name) setPersonProperties({ name: next.name });
  notifyLocalData('onboardingProfile');
  return next;
}

// OAuth changes the active local-data namespace as soon as the session lands.
// Stage the finished personalization first so that transition can transfer it,
// but keep the routing gate incomplete until the provider succeeds.
export async function stageOnboardingProfile(profile: OnboardingProfileInput) {
  const next = buildOnboardingProfile(profile);
  await Promise.all([
    AsyncStorage.setItem(scopedStorageKey(ONBOARDING_PROFILE_KEY), JSON.stringify(next)),
    setOnboardingCompletionPending(),
  ]);
  return next;
}

export async function completeStagedOnboarding() {
  await setOnboardingCompleted(true);
  notifyLocalData('onboardingProfile');
}

export async function clearOnboardingProfile() {
  await Promise.all([
    AsyncStorage.removeItem(scopedStorageKey(ONBOARDING_PROFILE_KEY)),
    AsyncStorage.removeItem(ONBOARDING_DRAFT_KEY),
    setOnboardingCompleted(false),
  ]);
  notifyLocalData('onboardingProfile');
}

// In-progress answers (see lib/onboardingDraft). Unscoped: they exist before
// any session, and the finished profile is what gets transferred on auth.
export async function readOnboardingDraft(): Promise<OnboardingDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_DRAFT_KEY);
    return raw ? normalizeOnboardingDraft(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export async function writeOnboardingDraft(draft: OnboardingDraft) {
  try {
    await AsyncStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
  } catch {}
}

export async function clearOnboardingDraft() {
  try {
    await AsyncStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {}
}

// Patch an already-completed profile in place (e.g. editing the name from the
// Account screen). Returns the updated profile, or null if none exists yet.
export async function updateOnboardingProfile(
  patch: Partial<Omit<OnboardingProfile, 'version' | 'completed' | 'completedAt'>>,
): Promise<OnboardingProfile | null> {
  const isCurrent = captureLocalDataOwner();
  const current = await readOnboardingProfile();
  if (!current || !isCurrent()) return null;
  return saveOnboardingProfile({ ...current, ...patch });
}

// Synchronous snapshot of the persisted profile, primed by the local-data
// scope gate. `undefined` = not primed yet; `null` = primed, no
// profile. Without it consumers first paint without the profile (default Ask
// suggestions, no curated Home verse) and repaint a tick later when
// AsyncStorage resolves.
let snapshot: OnboardingProfile | null | undefined;

export async function primeOnboardingProfileSnapshot(): Promise<void> {
  snapshot = await readOnboardingProfile();
}

export function useOnboardingProfile() {
  const { user, isSignedIn } = useAuth();
  const isCurrent = useLocalDataOwner();
  const [profile, setProfile] = useState<OnboardingProfile | null>(() => snapshot ?? null);
  const [loading, setLoading] = useState(snapshot === undefined);

  // Never raises `loading` — with a primed snapshot the profile is already on
  // screen, and flipping the flag back would blank consumers (e.g. Home's
  // curated card) for the length of a disk read.
  const refresh = useCallback(async () => {
    const next = await readOnboardingProfile();
    if (!isCurrent()) return null;
    snapshot = next;
    setProfile(next);
    setLoading(false);
    return next;
  }, [isCurrent]);

  const update = useCallback(
    async (patch: Partial<Omit<OnboardingProfile, 'version' | 'completed' | 'completedAt'>>) => {
      if (!isCurrent()) return null;
      const next = await updateOnboardingProfile(patch);
      if (!isCurrent()) return null;
      if (next) setProfile(next);
      if (next && user && isSignedIn) {
        import('@/lib/userDataSync').then(({ syncLocalProfile }) => {
          syncLocalProfile(user.id);
        }).catch(() => {});
      }
      return next;
    },
    [isCurrent, user, isSignedIn],
  );

  useEffect(() => {
    refresh();
    return subscribeLocalData('onboardingProfile', refresh);
  }, [refresh]);

  return { profile, loading, refresh, update };
}
