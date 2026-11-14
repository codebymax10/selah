import { STARTER_JOURNEYS } from '@/constants/StarterJourneys';
import type { CurrentNeed, ExperienceLevel, JoinReason } from '@/lib/useOnboardingProfile';

type Answers = { reason: JoinReason; experience: ExperienceLevel; needs: CurrentNeed[] };

// Everyone starts on the reading path, which begins with Mark. The app is for
// beginners, and a choice of first plan is a choice they can't yet make; short
// plans stay one tap away on the path. Only `why` follows their answers: one
// sentence that points back at what they told us, so the start still reads as
// chosen for them. Free-text answers aren't classified or sent to AI.
export function recommendFirstReading({ experience }: Answers) {
  const why =
    experience === 'new'
      ? 'Because you are just starting, you begin with Mark, the shortest account of Jesus’ life, one chapter a day with a guide beside you.'
      : experience === 'some'
        ? 'Because you know some of the stories, you read them as one story: the Gospel of Mark, start to finish, one chapter a day.'
        : 'Because you want the meaning behind what you know, you read Mark from start to finish, with the background that makes each chapter come alive.';
  const starter = STARTER_JOURNEYS.find(s => s.key === 'book-mark')!;
  return { starter, why };
}
