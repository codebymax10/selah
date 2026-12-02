import { posthog } from '@/lib/posthog';
import type { NotificationValueMoment } from '@/lib/notifications/primePromptEligibility';

// The single choke point for product analytics. Every event the app sends
// lives in EventProps below — screens call track(), never posthog.capture().
//
// PRIVACY RULE — event names and coarse properties only. Never send free text:
// no prayers, reflection answers, Ask questions, AI responses, note contents,
// or user-typed journey topics (a custom journey's title/subtitle derive from
// what the user typed — never send them). Book/chapter granularity is the
// ceiling; no verse-level references. To add an event, add it here so its
// properties pass this rule at one review point.

export type JourneyDaySource = 'path' | 'home_card' | 'notification' | 'widget' | 'picker' | 'other';

type EventProps = {
  // Activation + conversion
  onboarding_step_viewed: { step: string; step_index: number };
  onboarding_resumed: { step_index: number };
  onboarding_completed: { auth_method: 'apple' | 'google' | 'guest'; join_reason: string; experience: string; flow_version?: 'first_reading_v1' };
  onboarding_reading_completed: { starter_key: string };
  user_signed_in: { provider: 'apple' | 'google' };
  guest_session_started: { screen: 'sign_in' | 'onboarding' };
  account_upgraded: { provider: 'apple' | 'google' };
  upsell_shown: { feature: string | null };

  // Ask
  question_asked: { query_length: number; translation: string };
  question_answered: { passage_count: number; translation: string };
  answer_viewed: { passage_count: number; translation: string };
  follow_up_asked: { thread_length: number; query_length: number };
  insight_saved: { passage_count: number; translation: string };
  passage_opened_from_ask: { book_name: string; chapter: number };

  // Bible reader AI
  explain_opened: { kind: string; translation: string };
  explain_saved: { kind: string; translation: string };
  passage_chat_opened: { translation: string };

  // Reading + library. chapter_read = the chapter stayed open ≥30s with the
  // reader focused — "actually read", not a bounce. Deliberately no book or
  // chapter number: WHAT people read isn't the question, THAT they read is.
  chapter_read: { translation: string };
  highlight_created: { verse_count: number };
  note_created: { verse_count: number };

  // Preferences
  appearance_changed: { appearance: 'light' | 'dark' | 'system' };

  // Notifications
  notification_prime_shown: { moment: NotificationValueMoment; reask?: boolean };
  /** The reader's answer on our own invitation sheet ('not_now' includes a tap outside it). */
  notification_prime_answered: { moment: NotificationValueMoment; choice: 'yes' | 'not_now'; reask?: boolean; rhythm?: 'morning' | 'evening' };
  notification_optin: { granted: boolean; source: 'pre_prime' | 'account' | 'read_later' | 'save_place' };
  // A one-off reminder to read Day 1 later: Home's "No time now? Remind me
  // tonight" link (no source), or the "Save your place?" sheet on leaving it.
  read_later_set: { when: 'tonight' | 'tomorrow'; granted: boolean; source?: 'save_place' };
  notification_opened: { kind: string };

  // iOS widgets. `widget` is the widget kind tapped (verse, journey, ring, cross,
  // reading); `action` is where the tap led — never the verse or chapter itself.
  widget_opened: { widget: string; action: string };
  // Home's one-time "Selah on your Home Screen" card. cohort: 'existing' = a
  // reader from before the widgets shipped; 'new' = shown after their third day.
  // via: 'close' = the ×, 'guide' = closed after opening "Show me how".
  widget_intro_shown: { cohort: 'existing' | 'new' };
  widget_intro_opened: { cohort: 'existing' | 'new' };
  widget_intro_dismissed: { cohort: 'existing' | 'new'; via: 'close' | 'guide' };
  // The reader popup's More: a verse set on the Verse widget ("Chosen in
  // Selah"), or copied. Never which verse.
  widget_verse_set: { place: 'lock' | 'home'; verse_count: number };
  verse_copied: { verse_count: number };

  // Journeys
  /** plan_edition (Mark only): 'ramp' = Mark 1 as four short days (from Nov 26,
   *  2026), 'chapters' = the whole-chapter Day 1. Compare cohorts by it. */
  journey_started: { starter_key: string; day_count: number; plan_edition?: 'ramp' | 'chapters' };
  custom_journey_tapped: { signed_in: boolean };
  /** The AI returned a usable custom plan (the reader is now on the preview). */
  custom_journey_generated: { day_count: number };
  /** The reader tapped Begin on a custom plan — the custom twin of journey_started. */
  custom_journey_started: { day_count: number };
  /**
   * A journey day was opened. source = how the reader got there: the reading
   * path on Home, the short-plan card on Home, a notification, a widget, the
   * day picker inside the day screen, or anywhere else. completed = the day
   * was already done (a re-read).
   */
  journey_day_opened: {
    day_index: number;
    day_count: number;
    journey_type: 'starter' | 'custom';
    starter_key: string | null;
    source: JourneyDaySource;
    completed: boolean;
    plan_edition?: 'ramp' | 'chapters';
  };
  /** The day's READ row was tapped, opening the chapter in the reader. extra = one of the day's extra readings, not its own chapter. */
  journey_chapter_opened: { day_index: number; starter_key: string | null; extra: boolean };
  /**
   * seconds_on_day = time from opening this day to completing it (capped at
   * 3600). chapter_read = its own chapter was ticked Done in the reader first,
   * so a completion without reading shows up.
   */
  journey_day_completed: {
    day_index: number;
    day_count: number;
    journey_type: 'starter' | 'custom';
    starter_key: string | null;
    seconds_on_day: number;
    chapter_read: boolean;
    plan_edition?: 'ramp' | 'chapters';
  };
  /** Left a journey day without finishing it (back, swipe, or away to Ask). */
  journey_day_left: { day_index: number; starter_key: string | null; seconds_on_day: number; plan_edition?: 'ramp' | 'chapters' };
  /** A book day's "Ask Selah" question was tapped (the question itself is authored, never sent). */
  journey_ask_tapped: { day_index: number; starter_key: string | null; plan_edition?: 'ramp' | 'chapters' };
  journey_passage_read: { day_index: number; extra: boolean };
  /**
   * A journey set aside before it was finished: 'left' = Leave this journey
   * (its progress goes), 'paused' = the reader switched to another journey and
   * this one waits to be resumed.
   */
  journey_left: {
    day_count: number;
    days_done: number;
    journey_type: 'starter' | 'custom';
    starter_key: string | null;
    reason: 'left' | 'paused';
  };
  /** A paused journey came back as the active one, with its progress. */
  journey_resumed: {
    day_count: number;
    days_done: number;
    journey_type: 'starter' | 'custom';
    starter_key: string | null;
  };
  /** A stop on the reading path was tapped (its card opened). */
  road_stop_tapped: { kind: 'chapter' | 'quiz' | 'detour' | 'milestone'; state: 'done' | 'current' | 'locked' | 'open' };
  /** Reading-path special stops. stop_key is the road stop, e.g. 'mark:2:quiz' (book + chapter only). */
  road_detour_opened: { stop_key: string; completed: boolean };
  road_detour_completed: { stop_key: string };
  road_quiz_started: { stop_key: string };
  /** One quiz card answered. Quizzes never fail; this shows which cards are too hard. */
  road_quiz_answered: { stop_key: string; card_index: number; correct: boolean };
  road_quiz_completed: { stop_key: string; replay: boolean };
  /** Closed before the end; card_index is the card on screen (0 = intro). */
  road_quiz_left: { stop_key: string; card_index: number };
  /** days_taken = calendar days from starting the journey to finishing it. */
  journey_completed: { day_count: number; journey_type: 'starter' | 'custom'; starter_key: string | null; days_taken: number };
  /** Reader pushed past the "sealed for today" rest state into the next day. */
  journey_read_ahead: { day_index: number; day_count: number };
  /** We asked the OS for the rate-app sheet (it may silently decline to show). */
  review_prompt_requested: { sealed_days: number };

  // Library. saved_item_opened = a saved thing was revisited — the signal that
  // saving is a retention feature, not a write-only drawer. Opening the Library
  // itself is already covered by the global Screen event.
  saved_item_opened: { kind: 'highlight' | 'note' | 'reflection' | 'insight' | 'explanation' };

  // AI health. Graceful in-app failures never reach Sentry, so this is the only
  // signal that an edge function/model is degrading. `operation` is the AI op
  // name (explain, ask, reflect_question, ...), never user content.
  ai_request_failed: { operation: string; reason: 'network' | 'timeout' | 'auth' | 'guest_limit' | 'server' | 'empty' };
};

export function track<E extends keyof EventProps>(event: E, props: EventProps[E]): void {
  // `translation` doubles as a person property so any insight can be filtered
  // by what the person currently reads — events keep it fresh automatically.
  const translation = (props as Record<string, unknown>).translation;
  posthog.capture(event, typeof translation === 'string' ? { ...props, $set: { translation } } : props);
}

// Traits that make people segmentable in PostHog (filter any chart by who the
// person is). Same privacy ceiling as events: coarse enum-ish values only.
// `name` is the one deliberate exception to the no-free-text rule: the
// onboarding first name makes persons recognizable in the People list instead
// of a wall of UUIDs. First name only. (The account email is also copied to the
// person, but via identifyUser below — never through an event property.)
type PersonProps = {
  name: string;
  join_reason: string;
  experience: string;
  auth_provider: 'apple' | 'google';
  translation: string;
  /** Comma-joined kinds of the iOS widgets currently installed, or 'none'. */
  widget_kinds: string;
  /** The active journey: its starter key ('book-mark'), 'custom', or 'none'. */
  journey_key: string;
  /** Days completed on the active journey. */
  journey_days_done: number;
  /** Journeys finished, all time. */
  journeys_finished: number;
  /** Reading-path quizzes and detours finished, all time. */
  road_stops_done: number;
  /** Which Mark the reader is on: 'ramp' (Mark 1 as four short days, from
   *  Nov 26, 2026) or 'chapters'. Set when a Mark day opens; the cohort for
   *  comparing Day 2 / Day 7 return before and after the ramp. */
  mark_edition: 'ramp' | 'chapters';
};

export function setPersonProperties(props: Partial<PersonProps>): void {
  posthog.capture('$set', { $set: props });
}

// Identity follows the Supabase user id for everyone, guests included — the id
// survives the guest→account upgrade (linkIdentity), so one person = one
// lifetime in PostHog with no merge dance.
//
// The account email is the ONE identifier copied out of Supabase (deliberate,
// Jul 2026): it makes a person recognizable in the People list. It is re-sent on
// every identify, so existing accounts backfill on their next launch and an
// address change follows. Guests have no email and are left without one — they
// display by their onboarding first name instead. Erasure still holds:
// delete-account deletes the whole PostHog person.
export function identifyUser(
  userId: string,
  isGuest: boolean,
  email?: string | null,
): void {
  posthog.identify(userId, {
    $set: {
      is_guest: isGuest,
      ...(email ? { email } : {}),
    },
  });
}

export function resetAnalytics(): void {
  // Build/OTA stamps survive this: they are applied in before_send, not as
  // registered super properties (which reset() would wipe).
  posthog.reset();
}
