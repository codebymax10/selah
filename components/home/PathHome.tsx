import { useCallback, useEffect, useState } from 'react';
import { InteractionManager } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import ReadingPath from '@/components/journey/ReadingPath';
import StreakModal from '@/components/StreakModal';
import { useAuth } from '@/lib/AuthContext';
import { prefetchChapters } from '@/lib/bibleApi';
import { useJourney } from '@/lib/useJourney';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { useStreakDetails } from '@/lib/useStreak';
import { useTranslation } from '@/lib/useTranslation';
import { scheduleUserDataSync } from '@/lib/userDataSync';
import { flushQueuedReviewAsk } from '@/lib/reviewPrompt';

// Home as the reading path. The road is the screen; this wrapper carries the
// jobs the card-based Home used to do: the streak (and its cloud sync), the way
// into Account, warming the active plan's chapters, and lowering the sign-in
// hand-off veil once the road has settled. A short or custom plan is drawn as
// a road of its own (lib/journey/readingPath.ts), so it needs no card here.
export default function PathHome() {
  const router = useRouter();
  const { profile, loading: profileLoading } = useOnboardingProfile();
  const { active } = useJourney();
  const { user, isSignedIn, authHandoff, completeAuthHandoff } = useAuth();
  const [translation] = useTranslation();

  const firstName = profile?.name?.split(' ')[0] ?? 'friend';

  const streakDetails = useStreakDetails();
  const [streakOpen, setStreakOpen] = useState(false);

  // A peak seal (a week in, a part done, a streak landmark) queued the
  // store-review ask; it's spent once Home is back on screen and settled.
  useFocusEffect(useCallback(() => {
    const t = setTimeout(flushQueuedReviewAsk, 1200);
    return () => clearTimeout(t);
  }, []));

  // Push the day-log to the cloud when a new active day is recorded (signed-in
  // accounts only), as Home always has.
  useEffect(() => {
    if (isSignedIn && user) scheduleUserDataSync(user.id);
  }, [isSignedIn, user, streakDetails.openedDays.length]);

  // Warm every day's chapter of the active plan before the reader taps in.
  useEffect(() => {
    if (!active) return;
    prefetchChapters(active.days.map(d => ({ bookId: d.bookId, chapter: d.chapter })), translation);
  }, [active, translation]);

  // Lower the sign-in hand-off veil once the road has laid out and settled on
  // today, with a fallback so the veil can never stay up.
  const [pathReady, setPathReady] = useState(false);
  const onReady = useCallback(() => setPathReady(true), []);
  useEffect(() => {
    if (!authHandoff || !pathReady || profileLoading) return;
    const interaction = InteractionManager.runAfterInteractions(() => completeAuthHandoff());
    return () => interaction.cancel();
  }, [authHandoff, pathReady, profileLoading, completeAuthHandoff]);
  useEffect(() => {
    if (!authHandoff) return;
    const fallback = setTimeout(() => completeAuthHandoff(), 4000);
    return () => clearTimeout(fallback);
  }, [authHandoff, completeAuthHandoff]);

  return (
    <>
      <ReadingPath
        home={{
          streak: streakDetails.current,
          initial: firstName.charAt(0).toUpperCase(),
          onStreak: () => { Haptics.selectionAsync(); setStreakOpen(true); },
          onAccount: () => { Haptics.selectionAsync(); router.navigate('/(tabs)/account'); },
          onReady,
        }}
      />
      <StreakModal visible={streakOpen} onClose={() => setStreakOpen(false)} details={streakDetails} />
    </>
  );
}
