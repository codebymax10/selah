import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearJourneyData,
  readJourneyData,
  readTranslationData,
  subscribeLocalData,
  writeJourneyData,
} from '@/lib/localDataStore';
import { readOnboardingProfile } from '@/lib/useOnboardingProfile';
import { clearRemoteJourney, pullRemoteJourney, scheduleJourneySync } from '@/lib/journeySync';
import { generateJourney } from '@/lib/journey/generateJourney';
import { isJourneyComplete, type Journey, type JourneyState } from '@/lib/journey/types';
import { useAuth } from '@/lib/AuthContext';

export function useJourney() {
  const { user } = useAuth();
  const stateRef = useRef<JourneyState>({ version: 1, active: null, history: [], updatedAt: 0 });
  const [active, setActive] = useState<Journey | null>(null);
  const [history, setHistory] = useState<Journey[]>([]);
  const [loading, setLoading] = useState(true);

  const apply = useCallback((next: JourneyState) => {
    stateRef.current = next;
    setActive(next.active);
    setHistory(next.history);
  }, []);

  // Write locally + schedule a debounced remote push. Stamps updatedAt so the
  // synced copy can be reconciled by last-write-wins.
  const persist = useCallback((patch: Partial<JourneyState>, sync = true) => {
    const next: JourneyState = {
      ...stateRef.current,
      ...patch,
      version: 1,
      updatedAt: Date.now(),
    };
    apply(next);
    // notify=true so any other mounted useJourney (e.g. Home while the day
    // screen mutates) re-reads and stays in sync. Subscribers only read, so
    // there's no write loop.
    writeJourneyData(next, true).catch(() => {});
    if (sync && user) scheduleJourneySync(user.id, next);
    return next;
  }, [apply, user]);

  const refresh = useCallback(async () => {
    apply(await readJourneyData());
    setLoading(false);
  }, [apply]);

  // Hydrate locally, then reconcile with the remote copy (newest wins).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = await readJourneyData();
      if (cancelled) return;
      apply(local);
      setLoading(false);
      if (user) {
        const remote = await pullRemoteJourney(user.id);
        if (!cancelled && remote && remote.updatedAt > local.updatedAt) {
          apply(remote);
          writeJourneyData(remote, false).catch(() => {});
        }
      }
    })();
    return () => { cancelled = true; };
  }, [apply, user]);

  useEffect(() => subscribeLocalData('journey', refresh), [refresh]);

  // Generate a fresh journey from the saved onboarding profile. Replaces any
  // active journey (the single-hero model). Throws on failure for the caller
  // to surface.
  const generate = useCallback(async (opts?: { previousTitle?: string }) => {
    const profile = await readOnboardingProfile();
    if (!profile) throw new Error('Finish setup first so your journey can be personalized.');
    const translation = await readTranslationData();
    const journey = await generateJourney({ profile, translation, previousTitle: opts?.previousTitle });
    persist({ active: journey });
    return journey;
  }, [persist]);

  // Discard the current journey and build a new one (the "not feeling this" path).
  const regenerate = useCallback(async () => {
    const previousTitle = stateRef.current.active?.title;
    return generate({ previousTitle });
  }, [generate]);

  const discardActive = useCallback(() => {
    persist({ active: null });
  }, [persist]);

  const patchActiveDay = useCallback(
    (index: number, patch: Partial<Journey['days'][number]>) => {
      const current = stateRef.current.active;
      if (!current) return;
      const days = current.days.map(d => (d.index === index ? { ...d, ...patch } : d));
      persist({ active: { ...current, days } });
    },
    [persist],
  );

  // Mark a day done. When the last day completes, the journey graduates into
  // history and the hero card opens up for the next one.
  const markDayComplete = useCallback((index: number) => {
    const current = stateRef.current.active;
    if (!current) return;
    const days = current.days.map(d =>
      d.index === index ? { ...d, completed: true, completedAt: Date.now() } : d,
    );
    const updated: Journey = { ...current, days };
    if (isJourneyComplete(updated)) {
      const finished: Journey = { ...updated, completedAt: Date.now() };
      persist({ active: null, history: [finished, ...stateRef.current.history] });
    } else {
      persist({ active: updated });
    }
  }, [persist]);

  const setDayExplanation = useCallback((index: number, explanation: string) => {
    patchActiveDay(index, { explanation });
  }, [patchActiveDay]);

  const saveDayReflection = useCallback(
    (index: number, questions: string[], answers: string[]) => {
      patchActiveDay(index, { reflection: { questions, answers } });
    },
    [patchActiveDay],
  );

  const clearAll = useCallback(() => {
    apply({ version: 1, active: null, history: [], updatedAt: Date.now() });
    clearJourneyData().catch(() => {});
    if (user) clearRemoteJourney(user.id);
  }, [apply, user]);

  return {
    active,
    history,
    loading,
    generate,
    regenerate,
    discardActive,
    markDayComplete,
    setDayExplanation,
    saveDayReflection,
    refresh,
    clearAll,
  };
}
