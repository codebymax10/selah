import { warmChapterFromDisk } from '@/lib/bibleApi';
import { primeAskHistorySnapshot } from '@/lib/useAskHistory';
import { primeReaderSettingsSnapshot } from '@/lib/useBibleReaderSettings';
import { primeJourneySnapshot } from '@/lib/useJourney';
import { primeFirstReadingSnapshot } from '@/lib/firstReading';
import { primeLastReadSnapshot } from '@/lib/useLastRead';
import { primeLibrarySnapshot } from '@/lib/useLibrary';
import { primeOnboardingProfileSnapshot } from '@/lib/useOnboardingProfile';
import { primeActiveDaySnapshot } from '@/lib/useStreak';
import { primeTranslationSnapshot } from '@/lib/useTranslation';
import { migrateReaderThemeToAppearance } from '@/lib/useAppearance';

/**
 * Hydrates every synchronous screen snapshot after the active storage scope and
 * remote account merge are final, but before any data-consuming route mounts.
 * This makes the destination's first painted frame its real frame.
 */
export async function primeLocalDataSnapshots(): Promise<void> {
  const [lastRead, translation] = await Promise.all([
    primeLastReadSnapshot(),
    primeTranslationSnapshot(),
    primeAskHistorySnapshot(),
    primeLibrarySnapshot(),
    primeReaderSettingsSnapshot(),
    primeOnboardingProfileSnapshot(),
    primeJourneySnapshot(),
    primeActiveDaySnapshot(),
    primeFirstReadingSnapshot(),
  ]);

  // One-time hand-off from the retired reader Theme toggle into the app-wide
  // appearance preference. Runs here because it needs the final storage scope.
  await migrateReaderThemeToAppearance();

  // Best-effort disk warming belongs after last-read and translation resolve.
  // A missing cached chapter should never block the rest of the app handoff.
  await warmChapterFromDisk(lastRead.bookId, lastRead.chapter, translation).catch(() => {});
}
