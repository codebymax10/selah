import type { Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { callOpenRouterProxy } from '@/lib/openRouterProxy';
import { finalizeJourney, profileForAi } from '@/lib/journey/generateJourney';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';
import type { Journey } from '@/lib/journey/types';

// Serialize a journey back into the model's plan shape, so the revision prompt
// shows the model exactly what it produced and can edit it in place.
function serializeForPrompt(journey: Journey) {
  return {
    title: journey.title,
    subtitle: journey.subtitle,
    days: journey.days.map(d => ({
      theme: d.theme,
      book: d.bookName,
      chapter: d.chapter,
      verseStart: d.verseStart,
      verseEnd: d.verseEnd ?? d.verseStart,
    })),
  };
}

/**
 * Revise an already-generated journey from a free-text instruction ("make it 14
 * days instead of 7", "add more Psalms"). The model is given the current plan and
 * the request, and returns a full revised plan — re-validated by finalizeJourney
 * exactly like a fresh generation, so the 5–14 day envelope and book checks hold.
 */
export async function reviseJourney(args: {
  profile: OnboardingProfile;
  translation: Translation;
  journey: Journey;
  instruction: string;
  focus?: string;
}): Promise<Journey> {
  const { profile, translation, journey, instruction, focus } = args;

  // Both the instruction and the carried-over focus are reader text — block
  // clearly inappropriate / injection input outright so it tells them and stops.
  assertAiInputAllowed(instruction);
  if (focus) assertAiInputAllowed(focus);

  const content = await callOpenRouterProxy('journey_revise', {
    profile: profileForAi(profile),
    focus,
    instruction,
    currentPlan: serializeForPrompt(journey),
    translation,
  }, 'Journey revision failed');

  return finalizeJourney(content, translation, profile);
}
