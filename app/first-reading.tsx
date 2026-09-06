import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '@/lib/AuthContext';
import { openFirstReading } from '@/lib/firstReading';
import { primeJourneySnapshot } from '@/lib/useJourney';
import SelahLaunchScreen from '@/components/SelahLaunchScreen';
import RecoveryScreen from '@/components/RecoveryScreen';

// A gate destination, not another setup step. Auth and local account hydration
// have settled before this screen creates or resumes the chosen reading.
export default function FirstReadingHandoff() {
  const { user, isSignedIn, completeAuthHandoff } = useAuth();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const route = await openFirstReading(user?.id ?? null, isSignedIn);
      await primeJourneySnapshot();
      if (!cancelled) router.replace(route as never);
    })().catch(() => {
      if (!cancelled) { setFailed(true); completeAuthHandoff(); }
    });
    return () => { cancelled = true; };
  }, [user?.id, isSignedIn, router, completeAuthHandoff, attempt]);
  return failed
    ? <RecoveryScreen title="Your reading is still here" body="We couldn’t open it just now. Try again to continue." onAction={() => { setFailed(false); setAttempt(n => n + 1); }} />
    : <SelahLaunchScreen />;
}
