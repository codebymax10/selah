# Selah PostHog analysis — 2026-09-05

Data: all events Jul 8 – Sep 5 2026. "Real users" = everyone except the Internal/Test cohort, iOS Simulator, Android emulator, Cupertino (App Store review) and Google Play pre-launch robots (see Data quality). `build_profile` was NOT used as a filter (see Data quality #1).

## Who the users are

| | |
|---|---|
| Real persons ever | 90 (7 are install-only phantoms) |
| Saw onboarding | 80 |
| Completed onboarding | 63 (79%) |
| Platform | iOS 55 · iPadOS 5 · Android 3 |
| Country | US 46%; then PH, KE, IN, TT, GB, GH, AE, JP, 12 others with 1 |
| Sign-in | Apple 31 · Google 16 · Guest 15 (24%) |
| Why they came | understand 23 · closer to God 23 · guidance 8 · habit 6 · deeper 5 |
| Bible experience | new 20 · some 23 · regularly 23 |
| Translation | NLT 36 of 40 who set one; NIV 4, WEB 3, KJV 1 |

Onboarding drop-off (17 people): 7 never tapped past Welcome, 8 left on the "reason" step, 2 at the final sign-in step. Onboarding is fine.

## What they do

First core action after onboarding (63 users): 38 within 10 minutes, 3 later the same day, 7 only on a later day, 17 (27%) never.
First action type: read a chapter 24 · journey day 13 · Ask 7 · Explain 4. The Bible tab is the front door.

Feature reach (share of onboarded users who ever did it):

| Feature | Users |
|---|---|
| Read a chapter (≥30 s) | 59% |
| Started a journey | 57% |
| Completed a journey day | 32% |
| Asked a question | 32% |
| Opened Explain | 32% |
| Highlighted | 22% |
| Notification opt-in | 22% |
| Wrote a note | 8% |
| Reopened a saved item | 6% |

Sessions: 371 across 102 persons. Median 85 s, p75 4.3 min, p90 11 min. 30% of sessions are under 30 s; 28% have no core action.
Local time of day: peak 21:00–24:00 (80 opens), second peak 07:00–11:00.

Retention (onboarded, age-eligible): returned after day 1 = 56%, day 3 = 48%, day 7 = 38%, day 30 = 38% (n=13). 46% are one-day users.

Return ≥3 days later, by segment:

| Segment | Return |
|---|---|
| Completed a journey day | 85% |
| Did not complete a journey day | 29% |
| Notification opt-in | 93% |
| Never asked for notifications | 33% |
| Asked a question | 74% |
| Highlighted | 71% |
| Account | 53% |
| Guest | 33% |
| Reason "closer to God" | 59% |
| Reason "understand" | 42% |

Power users (≥4 active days): 21 people, 133 of 180 chapters read. Three archetypes: the Bible reader (TT, 41 chapters in 11 days, opens app 4×/day in short bursts, no journey), the journey devotee (NO, 30 straight days, 30 journey days), the studier (US, 15 chapters + 20 explains + 10 highlights in 4 days; SR, 34 highlights).

### Journeys
36 started. who-is-jesus 25 (69%), peace-in-anxiety 5, hope-when-hard 4, learning-to-pray 3, start-at-beginning 3, gods-love 3, living-it-out 1. Custom journey tapped by 6.
16 of 36 starters (44%) never sealed Day 1. Sessions that open a Journey Day but never complete it: 46, median 3 min (not a bounce; only 14 were under 60 s). People read the day and leave without tapping the complete button. When they do complete, median start→seal is 7 min.
who-is-jesus curve: 25 → 11 (day 1) → 10 → 6 → 4 → 3 → 1 → 1. Two journeys completed in total.
Read-ahead: 18 events from 8 users pushed past the daily seal.

### Ask
20 askers, 40 questions (avg 46 chars), 3.2 passages per answer. Follow-ups: 5 users. Insights saved: 3 users. Passage opened from an answer: 8 users (Psalms ×2, John, Romans, James, 1 John, 2 Cor, Revelation). 3 of 20 askers hit a server error (bible_search, Jul 30–Aug 4). After Ask, 25 users moved to Library (39 transitions).

### Reader, Explain, Library
Explain: 20 users, 57 opens (42 verse, 15 chapter), saved by 1 user.
Highlights: 14 users, 90 highlights (two users made 54). Notes: 5 users, 15 notes.
Library visited by 42 users, but only 4 of 16 savers ever reopened a saved item (2 people = 33 of 37 reopens).

### Notifications, misc
Pre-prime shown to 15 of 63 (it waits for a highlight or a sealed day). 14 said yes. 25 notification opens (21 journey, 4 verse) from 5 users.
Appearance changed: 1 user. Review prompt requested 7× (after 3 sealed days). Guest AI upsell shown 2×.
Growth: 1–3 new users/day Jul–mid Aug; inflection Aug 26 (mostly US iOS); DAU went 3–5 → 10–19. Weeks of Aug 24 / Aug 31: 34 / 23 new users.

## Data quality (fix these)
1. `build_profile = development` is stamped on the STORE build 1.0.1 (build 21) for 19 real users, plus 1.0.0 b15 and Android b6. `EXPO_PUBLIC_BUILD_PROFILE` was unset in that EAS build and `lib/posthog.ts` defaults to 'development'. Any "production only" filter drops the most engaged users (NO 30-day user, US studiers). Don't filter on it; default should fail loudly or be 'production'.
2. Google Play pre-launch robots: 12 Android persons (OnePlus8Pro / Pixel 6 Pro, no city or Boardman OR, locales en-PH/en-SG/en-NG/en-JM…, ~4-min sessions, stall at step 5, 3 "onboarded" as guests). Add to the internal cohort. Real Android users: 3.
3. Phantom persons: install-only persons and pairs created seconds apart still appear (Sep 5 GB pair). Installs are inflated ~10%.
4. Not tracked: reflect_started never fires; journey reflect has no success event (only failures); Explain Study-view toggle; paragraph/verse layout; translation switches; notification denial (1 event ever).

## Recommendations, in order
1. Fix the Journey Day seal leak. 44% of starters read Day 1 for ~3 min and never complete it; completing = 85% return. Seal on reaching the end, or a sticky "Finish today" that is impossible to miss.
2. Ask for notifications earlier. 93% say yes, 93% of them return, but only 15 of 63 were asked. Trigger after the first chapter read or first journey day. Default time: evening (21–23 local) or the user's first-open hour.
3. Kill the empty first Home. 27% do nothing after onboarding. End onboarding inside content (day 1 of their journey or a chapter), not on Home.
4. Convert guests after the first value moment. 24% choose guest; they return at 33% vs 53%.
5. Journey chooser: 69% pick who-is-jesus. Route by join reason ("closer" → peace/hope, "understand" → start-at-beginning) or accept it as the default path and make it excellent.
6. Ask: end each answer with suggested follow-ups (only 5 users ever follow up), auto-save threads (3 manual saves), watch bible_search failures (15% of askers hit one).
7. Library is write-only. Surface saved items on Home or in the reader; don't invest in Explain-save (1 user).
8. Let people read ahead (8 users pushed against the seal).
9. Find what happened Aug 26 and do it again.
10. Ignore Android for now (3 real users); check iPad layout (5 users).
