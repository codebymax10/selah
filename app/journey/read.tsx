// The Bible reader pushed ON TOP of a journey day for its READ rows. Sharing the
// tab's screen component means the day stays mounted underneath: opening is one
// native push and Done / exit is one pop, both instant. (Replacing the day with
// the `(tabs)` route instead re-created the whole tab navigator — Home flashed,
// then Bible — and coming back mounted a brand-new day.)
import { useState } from 'react';
import BibleScreen from '../(tabs)/bible';
import { peekJourneyReading } from '@/lib/journeyReading';

export default function JourneyReaderScreen() {
  const [session] = useState(peekJourneyReading);
  return <BibleScreen initialJourneyReading={session ?? undefined} />;
}
