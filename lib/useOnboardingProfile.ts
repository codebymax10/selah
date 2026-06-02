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
export type ExplanationStyle = 'simple' | 'practical' | 'deep' | 'devotional' | 'direct';
export type ReadingGoal = '2min' | '5min' | '10min' | '15min';

export type OnboardingProfile = {
  version: 2;
  completed: boolean;
  name: string;
  reason: JoinReason;
  experience: ExperienceLevel;
  needs: CurrentNeed[];
  style: ExplanationStyle;
  goal: ReadingGoal;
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
  new: 'Brand new',
  some: 'Some knowledge',
  sometimes: 'Read sometimes',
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

export const STYLE_LABELS: Record<ExplanationStyle, string> = {
  simple: 'Simple',
  practical: 'Practical',
  deep: 'Deep but understandable',
  devotional: 'Devotional',
  direct: 'Direct',
};

export const GOAL_LABELS: Record<ReadingGoal, string> = {
  '2min': '2 minutes',
  '5min': '5 minutes',
  '10min': '10 minutes',
  '15min': '15+ minutes',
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
const VALID_STYLE: ExplanationStyle[] = ['simple', 'practical', 'deep', 'devotional', 'direct'];
const VALID_GOAL: ReadingGoal[] = ['2min', '5min', '10min', '15min'];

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
    !VALID_STYLE.includes(profile.style as ExplanationStyle) ||
    !VALID_GOAL.includes(profile.goal as ReadingGoal) ||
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
    style: profile.style as ExplanationStyle,
    goal: profile.goal as ReadingGoal,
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

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { profile, loading, refresh };
}
