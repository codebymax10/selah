import { useCallback, useEffect, useMemo, useState } from 'react';
import { track } from '@/lib/analytics';
import { currentDayIndex, type Journey } from '@/lib/journey/types';
import { captureLocalDataOwner } from '@/lib/localDataScope';
import { useNotificationPreference } from '@/lib/useNotificationPreference';
import { requestNotificationPermission, rescheduleNotifications } from '@/lib/notifications/scheduler';
import {
  readLaterListeners,
  readLaterTarget,
  readReadLater,
  writeReadLater,
  type ReadLater,
} from '@/lib/notifications/readLaterStore';

// "No time now? Remind me tonight" under Day 1 on Home. A reader who lands on
// the road straight from onboarding without time to read leaves with a plan
// instead of nothing: one reminder later today (or tomorrow morning, late at
// night) that opens the day. Asking here is also the moment notification
// permission is most likely to be granted, so a yes turns daily reminders on.

export type ReadLaterOffer =
  | { kind: 'offer'; lead: string; action: string; onPress: () => void }
  | { kind: 'set'; label: string };

// Shown only on Day 1 of the active plan before it is read.
export function useReadLaterOffer(journey: Journey | null): ReadLaterOffer | null {
  const [later, setLater] = useState<ReadLater | null>(null);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, setPreference] = useNotificationPreference();

  useEffect(() => {
    let mounted = true;
    const owner = captureLocalDataOwner();
    const refresh = () => {
      void readReadLater().then(v => { if (mounted && owner()) setLater(v); });
    };
    refresh();
    readLaterListeners.add(refresh);
    return () => { mounted = false; readLaterListeners.delete(refresh); };
  }, []);

  const dayIndex = journey ? currentDayIndex(journey) : -1;
  const eligible = journey != null && dayIndex === 0 && !journey.days[0]?.completed;

  const onPress = useCallback(() => {
    if (!journey || busy) return;
    setBusy(true);
    const owner = captureLocalDataOwner();
    const { at, when } = readLaterTarget(new Date());
    void (async () => {
      const granted = await requestNotificationPermission().catch(() => false);
      track('notification_optin', { granted, source: 'read_later' });
      track('read_later_set', { when, granted });
      if (!owner()) return;
      if (!granted) { setDenied(true); return; }
      await writeReadLater({ journeyId: journey.id, dayIndex: 0, at: at.getTime() });
      setPreference('daily');
      void rescheduleNotifications();
    })().finally(() => setBusy(false));
  }, [journey, busy, setPreference]);

  const journeyId = journey?.id ?? null;
  // Memoized so the road's memoized segments don't re-render on every pass.
  return useMemo<ReadLaterOffer | null>(() => {
    if (!eligible || denied || !journeyId) return null;
    const now = Date.now();
    if (later && later.journeyId === journeyId && later.dayIndex === 0 && later.at > now) {
      const tomorrow = new Date(later.at).toDateString() !== new Date(now).toDateString();
      return { kind: 'set', label: tomorrow ? 'We’ll remind you tomorrow' : 'We’ll remind you tonight' };
    }
    const { when } = readLaterTarget(new Date(now));
    return { kind: 'offer', lead: 'No time now?', action: `Remind me ${when}`, onPress };
  }, [eligible, denied, journeyId, later, onPress]);
}
