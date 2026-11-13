import { useLocalDataOwner } from '@/lib/useLocalDataOwner';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  readJourneyData,
  readTranslationData,
  subscribeLocalData,
  writeJourneyData,
} from '@/lib/localDataStore';
import { readOnboardingProfile } from '@/lib/useOnboardingProfile';
import {
  clearJourneyForSync,
  persistJourneyChange,
  reconcileJourney,
} from '@/lib/journeySync';
import { nextJourneyUpdatedAt } from '@/lib/journeySyncHelpers';
import { generateJourney } from '@/lib/journey/generateJourney';
import { reviseJourney } from '@/lib/journey/reviseJourney';
import { buildJourneyFromStarter } from '@/constants/StarterJourneys';
import { refreshStarterContent } from '@/lib/journey/refreshStarterContent';
import {
  EMPTY_JOURNEY_STATE,
  isJourneyComplete,
  passageReadKey,
  type JourneyDayTarget,
  type Journey,
  type JourneyState,
} from '@/lib/journey/types';
import { useAuth } from '@/lib/AuthContext';
import { setPersonProperties, track } from '@/lib/analytics';

// Account-scope transitions prime this before screens mount, so Home's hero
// card starts with its final state instead of briefly rendering the loading or
// empty invitation while AsyncStorage resolves.
let snapshot: JourneyState | null = null;

export async function primeJourneySnapshot(): Promise<void> {
  snapshot = await readJourneyData();
}

// Save a day's devotional after the screen that asked for it has gone (the
// reader backed out while it was still being written). The hook's persist is
// tied to a mounted screen, so without this a finished — and already billed —
// devotional was dropped and generated again on the next open. Only lands if
// the same account scope is still active and the same journey/day/passage is
// still the target and has no explanation yet.
export async function saveDayExplanationDetached(
  target: JourneyDayTarget,
  explanation: string,
  ctx: { owner: () => boolean; userId: string | null; isSignedIn: boolean },
): Promise<boolean> {
  if (!ctx.owner()) return false;
  const disk = await readJourneyData();
  if (!ctx.owner()) return false;
  const current = snapshot && snapshot.updatedAt >= disk.updatedAt ? snapshot : disk;
  const active = current.active;
  const day = active?.days.find(d => d.index === target.dayIndex);
  if (!active || !day || active.id !== target.journeyId || passageReadKey(day) !== target.passageKey) return false;
  if (day.explanation) return false;
  const next: JourneyState = refreshStarterContent({
    ...current,
    active: { ...active, days: active.days.map(d => (d.index === target.dayIndex ? { ...d, explanation } : d)) },
    version: 1,
    updatedAt: nextJourneyUpdatedAt(current.updatedAt),
  });
  snapshot = next;
  await (ctx.userId && ctx.isSignedIn ? persistJourneyChange(ctx.userId, next) : writeJourneyData(next, true));
  return true;
}

// A journey dropped unfinished (an active journey is never finished: the last
// completed day moves it into history).
function trackLeft(active: Journey | null, reason: 'left' | 'replaced', nextId?: string) {
  if (!active || active.id === nextId) return;
  track('journey_left', {
    day_count: active.days.length,
    days_done: active.days.filter(d => d.completed).length,
    journey_type: active.starterKey ? 'starter' : 'custom',
    starter_key: active.starterKey ?? null,
    reason,
  });
}

export function useJourney() {
  const { user, isSignedIn } = useAuth();
  const isCurrent = useLocalDataOwner();
  const initial = snapshot ?? EMPTY_JOURNEY_STATE;
  const stateRef = useRef<JourneyState>(initial);
  const [active, setActive] = useState<Journey | null>(initial.active);
  const [history, setHistory] = useState<Journey[]>(initial.history);
  const [loading, setLoading] = useState(snapshot === null);

  const latestState = useCallback(() => snapshot && snapshot.updatedAt >= stateRef.current.updatedAt
    ? snapshot : stateRef.current, []);

  const apply = useCallback((raw: JourneyState) => {
    if (!isCurrent()) return;
    // Another mounted hook may have saved while this disk read was pending.
    // Adopt the newest snapshot, including for subscription-driven refreshes.
    const current = snapshot && snapshot.updatedAt > stateRef.current.updatedAt
      ? snapshot : stateRef.current;
    const next = refreshStarterContent(raw.updatedAt >= current.updatedAt ? raw : current);
    snapshot = next;
    stateRef.current = next;
    setActive(next.active);
    setHistory(next.history);
  }, [isCurrent]);

  // Write locally + schedule a debounced remote push. Stamps updatedAt so the
  // synced copy can be reconciled by last-write-wins.
  const persist = useCallback((patch: Partial<JourneyState>, sync = true) => {
    if (!isCurrent()) return;
    const current = latestState();
    const next: JourneyState = refreshStarterContent({
      ...current,
      ...patch,
      version: 1,
      updatedAt: nextJourneyUpdatedAt(current.updatedAt),
    });
    apply(next);
    // notify=true so any other mounted useJourney (e.g. Home while the day
    // screen mutates) re-reads and stays in sync. Subscribers only read, so
    // there's no write loop.
    const write = sync && user && isSignedIn
      ? persistJourneyChange(user.id, next)
      : writeJourneyData(next, true);
    write.catch(error => console.warn('[journey] local persistence failed', error));
    return next;
  }, [apply, isCurrent, latestState, user, isSignedIn]);

  const refresh = useCallback(async () => {
    apply(await readJourneyData());
    setLoading(false);
  }, [apply]);

  // Hydrate locally, then reconcile with the remote copy (newest wins).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = await readJourneyData();
      if (cancelled || !isCurrent()) return;
      // The module snapshot may already be AHEAD of storage: a write from
      // another mounted hook (the reader ticking a passage right before this
      // screen mounted) sits in the per-user storage queue for a moment. Never
      // let a stale read roll that back — same rule as the reconcile below.
      const acceptsLocal = local.updatedAt >= Math.max(stateRef.current.updatedAt, snapshot?.updatedAt ?? 0);
      apply(local);
      setLoading(false);
      // Stored text that a starter rewrite has superseded is written back once,
      // so the on-device notification scheduler (which reads storage directly)
      // and the synced copy carry the new chapters too.
      // Never migrate a rejected disk read: that would stamp stale progress
      // with a new revision. apply() has already refreshed the accepted state.
      if (acceptsLocal && refreshStarterContent(local) !== local) persist({});
      if (user && isSignedIn) {
        try {
          const reconciled = await reconcileJourney(user.id);
          // Reconciliation reads storage again after its network work. A mutation
          // made after that still has a strictly newer revision and must stay on
          // screen until the durable follow-up pass merges it.
          if (!cancelled && reconciled.updatedAt >= stateRef.current.updatedAt) {
            apply(reconciled);
          }
        } catch (error) {
          console.warn('[journey] reconciliation failed', error);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [apply, persist, isCurrent, user, isSignedIn]);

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
    trackLeft(stateRef.current.active, 'replaced', journey.id);
    persist({ active: journey });
  }, [persist]);

  // Instantiate a pre-authored starter and make it active (instant, offline).
  const startStarter = useCallback(async (starterKey: string) => {
    const profile = await readOnboardingProfile();
    const translation = await readTranslationData();
    const journey = buildJourneyFromStarter(starterKey, translation, profile);
    trackLeft(stateRef.current.active, 'replaced', journey.id);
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
    trackLeft(stateRef.current.active, 'left');
    setPersonProperties({ journey_key: 'none', journey_days_done: 0 });
    persist({ active: null });
  }, [persist]);

  const patchActiveDay = useCallback(
    (index: number, patch: Partial<Journey['days'][number]>, target?: JourneyDayTarget) => {
      if (!isCurrent()) return false;
      const current = latestState().active;
      const day = current?.days.find(d => d.index === index);
      if (!current || !day) return false;
      if (target && (current.id !== target.journeyId || passageReadKey(day) !== target.passageKey)) return false;
      const days = current.days.map(d => (d.index === index ? { ...d, ...patch } : d));
      persist({ active: { ...current, days } });
      return true;
    },
    [isCurrent, latestState, persist],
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

  const setDayExplanation = useCallback((target: JourneyDayTarget, explanation: string) => {
    return patchActiveDay(target.dayIndex, { explanation }, target);
  }, [patchActiveDay]);

  const markDayPassageRead = useCallback((target: JourneyDayTarget) => {
    if (!isCurrent()) return false;
    const current = latestState().active;
    const day = current?.days.find(d => d.index === target.dayIndex);
    if (!current || current.id !== target.journeyId || !day || day.readDone?.includes(target.passageKey)) return false;
    if (![day, ...(day.readings ?? [])].some(p => passageReadKey(p) === target.passageKey)) return false;
    return patchActiveDay(target.dayIndex, { readDone: [...(day.readDone ?? []), target.passageKey] });
  }, [isCurrent, latestState, patchActiveDay]);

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
    if (!isCurrent()) return;
    const cleared: JourneyState = {
      version: 1,
      active: null,
      history: [],
      updatedAt: nextJourneyUpdatedAt(stateRef.current.updatedAt),
    };
    apply(cleared);
    const write = user && isSignedIn
      ? clearJourneyForSync(user.id, cleared)
      : writeJourneyData(cleared, true);
    write.catch(error => console.warn('[journey] clear persistence failed', error));
  }, [apply, isCurrent, user, isSignedIn]);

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
    markDayPassageRead,
    saveDayReflection,
    refresh,
    clearAll,
  };
}
