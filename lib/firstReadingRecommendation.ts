import { STARTER_JOURNEYS } from '@/constants/StarterJourneys';
import type { CurrentNeed, ExperienceLevel, JoinReason } from '@/lib/useOnboardingProfile';

type Answers = { reason: JoinReason; experience: ExperienceLevel; needs: CurrentNeed[] };

// Use only explicit choices. Free-text answers aren't classified or sent to AI.
export function recommendFirstReading({ reason, experience, needs }: Answers) {
  // `why` opens the reveal paragraph: one sentence that points back at THEIR
  // answer, so the pick reads as chosen for them, not a default.
  let key = 'book-mark';
  let why =
    experience === 'new'
      ? 'Because you are just starting, you begin with Mark, the shortest account of Jesus’ life, one chapter a day with a guide beside you.'
      : experience === 'some'
        ? 'Because you know some of the stories, you read them as one story: the Gospel of Mark, start to finish, one chapter a day.'
        : 'Because you want the meaning behind what you know, you read Mark from start to finish, with the background that makes each chapter come alive.';
  if (needs.includes('prayer')) {
    key = 'learning-to-pray';
    why = 'Because you asked for help with prayer, your first reading begins with how Jesus teaches us to approach God.';
  } else if (reason === 'understand' && experience !== 'new') {
    key = 'start-at-beginning';
    why = 'Because you want to understand the Bible, your first reading follows the larger story that connects its passages.';
  } else if (reason === 'guidance' || reason === 'deeper' || (reason === 'habit' && experience === 'regularly')) {
    key = 'living-it-out';
    why =
      reason === 'guidance'
        ? 'Because you are looking for guidance, your first reading is about how following Jesus shapes real, everyday choices.'
        : reason === 'deeper'
          ? 'Because you want to go deeper, your first reading moves from knowing about Jesus to living what you know.'
          : 'Because you know the basics and want a daily rhythm, your first reading puts them to work in ordinary days.';
  } else if (reason === 'closer' && experience !== 'new') {
    key = 'gods-love';
    why = 'Because you want to grow closer to God, your first reading begins with his love and what it means for your relationship with him.';
  }
  const starter = STARTER_JOURNEYS.find(s => s.key === key)!;
  return { starter, why };
}
