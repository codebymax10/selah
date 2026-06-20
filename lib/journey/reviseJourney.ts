import { BIBLE_BOOKS, type Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { JOURNEY_SYSTEM_PROMPT, buildJourneyRevisionPrompt } from '@/lib/aiPrompts/journeyPrompt';
import { callOpenRouterProxy } from '@/lib/openRouterProxy';
import { describeReader, finalizeJourney } from '@/lib/journey/generateJourney';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';
import type { Journey } from '@/lib/journey/types';

// Serialize a journey back into the model's plan shape, so the revision prompt
// shows the model exactly what it produced and can edit it in place.
function serializeForPrompt(journey: Journey): string {
  return JSON.stringify({
    title: journey.title,
    subtitle: journey.subtitle,
    days: journey.days.map(d => ({
      theme: d.theme,
      book: d.bookName,
      chapter: d.chapter,
      verseStart: d.verseStart,
      verseEnd: d.verseEnd ?? d.verseStart,
    })),
  });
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

  const content = await callOpenRouterProxy(
    {
      model: 'google/gemini-3.1-flash-lite',
      max_tokens: 1800,
      temperature: 0.6,
      messages: [
        { role: 'system', content: JOURNEY_SYSTEM_PROMPT },
        {
          role: 'user',
          content: buildJourneyRevisionPrompt({
            allowedBooks: BIBLE_BOOKS.map(b => b.name),
            description: describeReader(profile),
            currentPlan: serializeForPrompt(journey),
            instruction,
            focus,
          }),
        },
      ],
    },
    'Journey revision failed',
    'journey',
  );

  return finalizeJourney(content, translation, profile);
}
