# PostHog post-wizard report

The wizard has completed a deep integration of PostHog analytics into Selah. Changes include: installing and configuring the PostHog React Native SDK, wiring `PostHogProvider` and screen tracking into the root layout, identifying real users on sign-in via `onAuthStateChange`, resetting identity on sign-out, and capturing 12 business-critical events across 7 files. Environment variables are stored in `.env` and never hardcoded.

## Events instrumented

| Event name | Description | File |
|---|---|---|
| `onboarding_completed` | User finished the onboarding flow and signed in or continued as guest | `app/onboarding.tsx` |
| `user_signed_in` | Returning user signed in with Apple or Google on the sign-in screen | `app/(auth)/sign-in.tsx` |
| `guest_session_started` | User chose to continue as a guest without signing in | `app/(auth)/sign-in.tsx`, `app/onboarding.tsx` |
| `question_asked` | User submitted a Bible question to the Ask AI feature | `app/(tabs)/ask.tsx` |
| `follow_up_asked` | User submitted a follow-up question within an existing Ask thread | `app/(tabs)/ask.tsx` |
| `insight_saved` | User saved an AI Bible answer to their library as an insight | `app/(tabs)/ask.tsx` |
| `passage_opened_from_ask` | User tapped a scripture passage card in Ask to open it in the Bible reader | `app/(tabs)/ask.tsx` |
| `journey_started` | User began a pre-authored reading journey from the journey chooser | `app/journey/new.tsx` |
| `custom_journey_tapped` | User tapped 'Shape your own' to start composing a custom journey | `app/journey/new.tsx` |
| `journey_day_completed` | User completed a day in their active reading journey | `app/journey/[day].tsx` |
| `journey_completed` | User finished the final day and completed an entire reading journey | `app/journey/[day].tsx` |
| `account_upgraded` | Guest user upgraded to a full account by signing in with a provider | `app/(tabs)/account.tsx` |

## Next steps

We've built a dashboard and five insights to monitor user behavior based on the events just instrumented:

- **Dashboard**: [Analytics basics (wizard)](https://us.posthog.com/project/502887/dashboard/1815536)
- [Onboarding → Engagement funnel](https://us.posthog.com/project/502887/insights/Wj5lx9Ob) — conversion from sign-up through first question to saved insight
- [Daily Bible questions asked](https://us.posthog.com/project/502887/insights/HzrXXKGH) — DAU trend for Ask feature engagement
- [Journey completion funnel](https://us.posthog.com/project/502887/insights/7RH4cw7c) — started → day completed → journey finished
- [New signups by auth method](https://us.posthog.com/project/502887/insights/UgiXkNe3) — onboarding completions broken down by apple/google/guest
- [Guest to account conversion](https://us.posthog.com/project/502887/insights/uc8xiGtj) — guests vs accounts created, churn signal

## Verify before merging

- [ ] Run a full production build (the wizard only verified the files it touched) and fix any lint or type errors introduced by the generated code.
- [ ] Run the test suite — call sites that were rewritten or instrumented may need updated mocks or fixtures.
- [ ] Add `EXPO_PUBLIC_POSTHOG_TOKEN` and `EXPO_PUBLIC_POSTHOG_HOST` to `.env.example` and any monorepo/bootstrap scripts so collaborators know what to set.
- [ ] Confirm the returning-visitor path also calls `identify` — the current `onAuthStateChange` handler identifies on every session restore, but verify this fires correctly on a cold launch with a stored Supabase session.

### Agent skill

We've left an agent skill folder in your project at `.claude/skills/integration-expo/`. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.
