import { supabase } from '@/lib/supabase';
import { normalizeJourneyState } from '@/lib/localDataStore';
import type { JourneyState } from '@/lib/journey/types';

// Journey sync is intentionally standalone and fully defensive: it stores the
// whole JourneyState as a single JSONB blob (one row per user, like
// reading_progress) and resolves conflicts by last-write-wins on the embedded
// `updatedAt`. Every call swallows its errors so the journey feature keeps
// working purely local-first even before the `journeys` migration is applied
// to the Supabase project.

const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

export async function pullRemoteJourney(userId: string): Promise<JourneyState | null> {
  try {
    const { data, error } = await supabase
      .from('journeys')
      .select('state')
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return normalizeJourneyState((data as { state: unknown }).state);
  } catch {
    return null;
  }
}

export async function pushJourney(userId: string, state: JourneyState): Promise<void> {
  try {
    const { error } = await supabase
      .from('journeys')
      .upsert({ user_id: userId, state }, { onConflict: 'user_id' });
    if (error) console.warn('[sync] journey push failed', error.message);
  } catch (error) {
    console.warn('[sync] journey push threw', error);
  }
}

export function scheduleJourneySync(userId: string, state: JourneyState) {
  const existing = pendingTimers.get(userId);
  if (existing) clearTimeout(existing);
  pendingTimers.set(
    userId,
    setTimeout(() => {
      pendingTimers.delete(userId);
      pushJourney(userId, state);
    }, 600),
  );
}

export async function clearRemoteJourney(userId: string): Promise<void> {
  try {
    const { error } = await supabase.from('journeys').delete().eq('user_id', userId);
    if (error) console.warn('[sync] journey clear failed', error.message);
  } catch (error) {
    console.warn('[sync] journey clear threw', error);
  }
}
