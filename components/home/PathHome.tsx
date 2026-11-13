import { useCallback, useEffect, useMemo, useState } from 'react';
import { InteractionManager } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import ReadingPath from '@/components/journey/ReadingPath';
import JourneyCard from '@/components/JourneyCard';
import StreakModal from '@/components/StreakModal';
import { isBookJourney } from '@/constants/StarterJourneys';
import { useAuth } from '@/lib/AuthContext';
import { prefetchChapters } from '@/lib/bibleApi';
import { claimNavigation } from '@/lib/navigationGuard';
import { useJourney } from '@/lib/useJourney';
import { useLibrary } from '@/lib/useLibrary';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { useStreakDetails } from '@/lib/useStreak';
import { useTranslation } from '@/lib/useTranslation';
import { scheduleUserDataSync } from '@/lib/userDataSync';
import { noteDayOpenSource } from '@/lib/journey/dayOpenSource';

// Home as the reading path. The road is the screen; this wrapper carries the
// jobs the card-based Home used to do: the streak (and its cloud sync), the way
// into Account, warming the active plan's chapters, lowering the sign-in
// hand-off veil once the road has settled, and — for a reader on a short or
// custom plan — that plan's card above the road, so the road never replaces it.
export default function PathHome() {
  const router = useRouter();
  const { profile, loading: profileLoading } = useOnboardingProfile();
  const { highlights, notes, reflections, insights } = useLibrary();
  const { active, history, loading: journeyLoading } = useJourney();
  const { user, isSignedIn, authHandoff, completeAuthHandoff } = useAuth();
  const [translation] = useTranslation();

  const firstName = profile?.name?.split(' ')[0] ?? 'friend';

  const activityTimestamps = useMemo(
    () => [...highlights, ...notes, ...reflections, ...insights].map(item => item.savedAt),
    [highlights, notes, reflections, insights],
  );
  const streakDetails = useStreakDetails(activityTimestamps);
  const [streakOpen, setStreakOpen] = useState(false);

  // Push the day-log to the cloud when a new active day is recorded (signed-in
  // accounts only), as Home always has.
  useEffect(() => {
    if (isSignedIn && user) scheduleUserDataSync(user.id);
  }, [isSignedIn, user, streakDetails.total]);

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

  function openDay(dayIndex: number) {
    if (!claimNavigation()) return;
    noteDayOpenSource('home_card');
    router.push(`/journey/${dayIndex}`);
  }

  // A plan that isn't on the road keeps its own card at the top.
  const offRoad = active != null && !isBookJourney(active);
  const header = offRoad ? (
    <JourneyCard
      active={active}
      hasHistory={history.length > 0}
      loading={journeyLoading}
      onContinue={openDay}
      onOpenCreate={() => router.push('/journey/new')}
    />
  ) : undefined;

  return (
    <>
      <ReadingPath
        home={{
          streak: streakDetails.current,
          initial: firstName.charAt(0).toUpperCase(),
          onStreak: () => { Haptics.selectionAsync(); setStreakOpen(true); },
          onAccount: () => { Haptics.selectionAsync(); router.navigate('/(tabs)/account'); },
          onReady,
          header,
        }}
      />
      <StreakModal visible={streakOpen} onClose={() => setStreakOpen(false)} details={streakDetails} />
    </>
  );
}
