import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

export type JoinReason = 'understand' | 'closer' | 'habit' | 'guidance' | 'deeper';
export type ExperienceLevel = 'new' | 'some' | 'sometimes' | 'regularly';
export type CurrentNeed =
  | 'anxiety'
  | 'purpose'
  | 'discipline'
  | 'doubt'
  | 'relationships'
  | 'forgiveness'
  | 'consistency';

export type OnboardingProfile = {
  version: 2;
  completed: boolean;
  name: string;
  reason: JoinReason;
  experience: ExperienceLevel;
  needs: CurrentNeed[];
  completedAt: number;
};

export const ONBOARDING_PROFILE_KEY = 'selah_onboarding_profile_v2';

export const REASON_LABELS: Record<JoinReason, string> = {
  understand: 'Understand the Bible',
  closer: 'Grow closer to God',
  habit: 'Build a habit',
  guidance: 'Find guidance',
  deeper: 'Go deeper',
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  new: 'Just beginning',
  some: 'Know the basics',
  sometimes: 'Read on and off',
  regularly: 'Read regularly',
};

export const NEED_LABELS: Record<CurrentNeed, string> = {
  anxiety: 'Anxiety',
  purpose: 'Purpose',
  discipline: 'Discipline',
  doubt: 'Doubt',
  relationships: 'Relationships',
  forgiveness: 'Forgiveness',
  consistency: 'Consistency',
};

const VALID_REASONS: JoinReason[] = ['understand', 'closer', 'habit', 'guidance', 'deeper'];
const VALID_EXPERIENCE: ExperienceLevel[] = ['new', 'some', 'sometimes', 'regularly'];
const VALID_NEEDS: CurrentNeed[] = [
  'anxiety',
  'purpose',
  'discipline',
  'doubt',
  'relationships',
  'forgiveness',
  'consistency',
];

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
    completedAt: profile.completedAt,
  };
}

export async function readOnboardingProfile(): Promise<OnboardingProfile | null> {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_PROFILE_KEY);
    if (!raw) return null;
    return normalizeProfile(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveOnboardingProfile(
  profile: Omit<OnboardingProfile, 'version' | 'completed' | 'completedAt'>,
) {
  const next: OnboardingProfile = {
    ...profile,
    name: profile.name.trim(),
    needs: profile.needs.slice(0, 3),
    version: 2,
    completed: true,
    completedAt: Date.now(),
  };

  await AsyncStorage.setItem(ONBOARDING_PROFILE_KEY, JSON.stringify(next));
  return next;
}

export async function clearOnboardingProfile() {
  await AsyncStorage.removeItem(ONBOARDING_PROFILE_KEY);
}

// Patch an already-completed profile in place (e.g. editing the name from the
// Account screen). Returns the updated profile, or null if none exists yet.
export async function updateOnboardingProfile(
  patch: Partial<Omit<OnboardingProfile, 'version' | 'completed' | 'completedAt'>>,
): Promise<OnboardingProfile | null> {
  const current = await readOnboardingProfile();
  if (!current) return null;
  return saveOnboardingProfile({ ...current, ...patch });
}

export function useOnboardingProfile() {
  const [profile, setProfile] = useState<OnboardingProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const next = await readOnboardingProfile();
    setProfile(next);
    setLoading(false);
    return next;
  }, []);

  const update = useCallback(
    async (patch: Partial<Omit<OnboardingProfile, 'version' | 'completed' | 'completedAt'>>) => {
      const next = await updateOnboardingProfile(patch);
      if (next) setProfile(next);
      return next;
    },
    [],
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { profile, loading, refresh, update };
}
