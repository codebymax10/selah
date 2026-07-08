import { posthog } from '@/lib/posthog';

// The single choke point for product analytics. Every event the app sends
// lives in EventProps below — screens call track(), never posthog.capture().
//
// PRIVACY RULE — event names and coarse properties only. Never send free text:
// no prayers, reflection answers, Ask questions, AI responses, note contents,
// or user-typed journey topics (a custom journey's title/subtitle derive from
// what the user typed — never send them). Book/chapter granularity is the
// ceiling; no verse-level references. To add an event, add it here so its
// properties pass this rule at one review point.

type EventProps = {
  // Activation + conversion
  onboarding_step_viewed: { step: string; step_index: number };
  onboarding_completed: { auth_method: 'apple' | 'google' | 'guest'; join_reason: string; experience: string };
  user_signed_in: { provider: 'apple' | 'google' };
  guest_session_started: { screen: 'sign_in' | 'onboarding' };
  account_upgraded: { provider: 'apple' | 'google' };
  upsell_shown: { feature: string | null };

  // Ask
  question_asked: { query_length: number; translation: string };
  follow_up_asked: { thread_length: number; query_length: number };
  insight_saved: { passage_count: number; translation: string };
  passage_opened_from_ask: { book_name: string; chapter: number };

  // Bible reader AI
  explain_opened: { kind: string; translation: string };
  explain_saved: { kind: string; translation: string };
  reflect_started: { translation: string };

  // Reading + library. chapter_read = the chapter stayed open ≥30s with the
  // reader focused — "actually read", not a bounce. Deliberately no book or
  // chapter number: WHAT people read isn't the question, THAT they read is.
  chapter_read: { translation: string };
  highlight_created: { verse_count: number };
  note_created: { verse_count: number };

  // Notifications
  notification_optin: { granted: boolean; source: 'pre_prime' | 'account' };
  notification_opened: { kind: string };

  // Journeys
  journey_started: { starter_key: string; day_count: number };
  custom_journey_tapped: { signed_in: boolean };
  journey_day_completed: { day_index: number; day_count: number; journey_type: 'starter' | 'custom'; starter_key: string | null };
  journey_completed: { day_count: number; journey_type: 'starter' | 'custom'; starter_key: string | null };
  /** Reader pushed past the "sealed for today" rest state into the next day. */
  journey_read_ahead: { day_index: number; day_count: number };
};

export function track<E extends keyof EventProps>(event: E, props: EventProps[E]): void {
  posthog.capture(event, props);
}

// Identity follows the Supabase user id for everyone, guests included — the id
// survives the guest→account upgrade (linkIdentity), so one person = one
// lifetime in PostHog with no merge dance.
export function identifyUser(userId: string, isGuest: boolean): void {
  posthog.identify(userId, { $set: { is_guest: isGuest } });
}

export function resetAnalytics(): void {
  posthog.reset();
}
