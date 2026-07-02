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
import { reviseJourney } from '@/lib/journey/reviseJourney';
import { buildJourneyFromStarter } from '@/constants/StarterJourneys';
import { isJourneyComplete, type Journey, type JourneyState } from '@/lib/journey/types';
import { useAuth } from '@/lib/AuthContext';

export function useJourney() {
  const { user, isSignedIn } = useAuth();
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
    if (sync && user && isSignedIn) scheduleJourneySync(user.id, next);
    return next;
  }, [apply, user, isSignedIn]);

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
      if (user && isSignedIn) {
        const remote = await pullRemoteJourney(user.id);
        // Compare against the CURRENT local state, not the `local` captured
        // before this await. If the user mutated the journey while the pull was
        // in flight (e.g. tapped "Mark day complete" right after launch), that
        // change went through persist() and bumped stateRef.current.updatedAt;
        // comparing to the stale `local` could let an older remote overwrite it.
        // The effect also re-runs on every `user` identity change (token
        // refresh, ~hourly), so this window re-opens periodically, not just at
        // launch — which makes the stale comparison worth closing.
        if (!cancelled && remote && remote.updatedAt > stateRef.current.updatedAt) {
          apply(remote);
          writeJourneyData(remote, false).catch(() => {});
        }
      }
    })();
    return () => { cancelled = true; };
  }, [apply, user, isSignedIn]);

  useEffect(() => subscribeLocalData('journey', refresh), [refresh]);

  // Build a custom journey from the saved profile + a free-text focus, WITHOUT
  // persisting it — so the create screen can reveal the plan before committing.
  // Throws on failure for the caller to surface.
  const buildCustom = useCallback(async (opts?: { focus?: string; previousTitle?: string }) => {
    const profile = await readOnboardingProfile();
    if (!profile) throw new Error('Finish setup first so your journey can be personalized.');
    const translation = await readTranslationData();
    return generateJourney({ profile, translation, focus: opts?.focus, previousTitle: opts?.previousTitle });
  }, []);

  // Revise an already-previewed custom journey from a free-text instruction,
  // WITHOUT persisting it — the create screen swaps the preview for the result.
  const reviseCustom = useCallback(
    async (opts: { journey: Journey; instruction: string; focus?: string }) => {
      const profile = await readOnboardingProfile();
      if (!profile) throw new Error('Finish setup first so your journey can be personalized.');
      const translation = await readTranslationData();
      return reviseJourney({
        profile,
        translation,
        journey: opts.journey,
        instruction: opts.instruction,
        focus: opts.focus,
      });
    },
    [],
  );

  // Make a journey the active one. Replaces any current journey (single-hero
  // model); an incomplete previous journey is dropped (not archived).
  const commit = useCallback((journey: Journey) => {
    persist({ active: journey });
  }, [persist]);

  // Instantiate a pre-authored starter and make it active (instant, offline).
  const startStarter = useCallback(async (starterKey: string) => {
    const profile = await readOnboardingProfile();
    const translation = await readTranslationData();
    const journey = buildJourneyFromStarter(starterKey, translation, profile);
    persist({ active: journey });
    return journey;
  }, [persist]);

  // Build + commit in one step (kept for callers that don't need a preview).
  const generate = useCallback(async (opts?: { focus?: string; previousTitle?: string }) => {
    const journey = await buildCustom(opts);
    commit(journey);
    return journey;
  }, [buildCustom, commit]);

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

  const setDayPrayer = useCallback((index: number, prayer: string) => {
    patchActiveDay(index, { prayer });
  }, [patchActiveDay]);

  const saveDayReflection = useCallback(
    (index: number, questions: string[], answers: string[], response?: string) => {
      patchActiveDay(index, { reflection: { questions, answers, response } });
    },
    [patchActiveDay],
  );

  const clearAll = useCallback(() => {
    apply({ version: 1, active: null, history: [], updatedAt: Date.now() });
    clearJourneyData().catch(() => {});
    if (user && isSignedIn) clearRemoteJourney(user.id);
  }, [apply, user, isSignedIn]);

  return {
    active,
    history,
    loading,
    generate,
    buildCustom,
    reviseCustom,
    commit,
    startStarter,
    regenerate,
    discardActive,
    markDayComplete,
    setDayExplanation,
    setDayPrayer,
    saveDayReflection,
    refresh,
    clearAll,
  };
}
