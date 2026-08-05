# CLAUDE.md

Selah — a Bible companion: guided reading with AI explanations, reflection, and saved insights.

## Communication

Be brief and plain. Answer the question directly, in simple words — no long explanations, background, or caveats unless asked. Prefer one short paragraph over sections and bullet lists.

## Commands

- `npx expo run:ios` (Xcode 26+ — NOT `expo start`/Expo Go; custom native module) · `npx expo run:android`
- `npx tsc --noEmit` · `npx expo lint`
- After editing Swift in `modules/liquid-glass`: `cd ios && pod install`
- `ios/`/`android/` are gitignored, regenerated (CNG); only `modules/liquid-glass/` native code is tracked.

## Architecture

- **Routing:** Expo Router v6. One gate, `useProtectedRoute` in `app/_layout.tsx`: not onboarded→`/onboarding`; onboarded, no session/guest→`/(auth)/sign-in`; else→`/(tabs)`. Screens never navigate themselves.
- **Auth:** `AuthProvider`+`GateProvider`. Guests = real Supabase *anonymous* sessions (`isGuest`=`user.is_anonymous`), minted only ON CHOICE — "Continue as guest" or a provider tap that needs one — NEVER at launch (a launch mint made every onboarding sign-in a `linkIdentity` upgrade: two provider round trips for returning readers, no native Apple sheet, and `merge-guest-account` on every reinstall; PostHog needs no mint — `identify()` folds the pre-auth distinct_id in). Never minted post-sign-out. A session arriving mid-onboarding unmounts `LocalDataScopeGate` children and resets progress, so any mint must be awaited behind the handoff veil, never fire-and-forget. Where a guest DOES exist (Account-tab upgrade), upgrade via `linkIdentity()` keeps data — `createAccount`, never a fresh sign-in, which would orphan it. Only a NON-anonymous session may complete a staged onboarding (`hasPermanentAccount`) — "a session exists" no longer means "signed in". Google OAuth uses the web flow (PKCE); Apple uses the native sheet except when upgrading a guest.
- **Tabs:** Home, Bible, Ask, Library (`study.tsx`), Account. iOS = a bare native `UITabBar` overlaid on the key window (`modules/liquid-glass/ios/NativeTabBarManager`); detect taps via `UITabBarDelegate` (NOT a `UITabBarController`, NOT KVO). Android = `LamplightTabBar`: floating liquid-glass pill (expo-blur dimezis + warm translucent wash — the wash prevents Android blur's gray cast), engraved SVG glyphs, sentence-case Newsreader labels, and a moving frosted-glass selection lens with terracotta active ink. In the Bible reader both platforms move the bar below the screen on downward scroll and while the verse-action popup is open. Blur re-added at user request Jul 2026 (was once removed for perf — verify scroll on device).
- **Journeys:** `app/journey/*`, `lib/journey/*` — pre-authored starters (`StarterJourneys.ts`) or AI-generated plans.
- **Bible reader:** `app/(tabs)/bible.tsx`. `VerseRow` renders each verse as one `<Text>` **per word** in a `flexWrap` row, NOT a single multiline `<Text>` — on RN 0.81 New Arch (iOS), a multiline custom-font (Newsreader/SourceSerif4) `<Text>` intermittently drops a wrapped line, missing from BOTH paint and `onTextLayout` while still reserving its height (the "cut-off" verse, e.g. Phil 4:17). Don't collapse it back to one `<Text>`, and don't measure wrapping via `onTextLayout` (it under-reports the same way). Chapter list is a plain `ScrollView` (un-virtualized).
- **Wrappable text everywhere else:** `components/WrapText.tsx` — the shared per-word fix for the same bug. Any custom-font `<Text>` that can wrap must go through it (all screens/components already do): same `style` as a plain Text (layout props auto-lift to the row), `segments` for inline tappable spans, `maxLines` instead of `numberOfLines` (height clamp, no ellipsis), `leading` for the journey-day drop-cap spacer.
- **AI:** `lib/openRouterProxy.ts` → `supabase/functions/openrouter-chat` (sole source of truth for guest limits; fires `AccountUpsellModal`). Prompts in `lib/aiPrompts/`; safety via `lib/aiGuard`.
- **Data:** local-first AsyncStorage (`lib/localDataStore.ts`) mirrored to Supabase (`lib/userDataSync.ts`).
- **Design:** light-locked (`Appearance.setColorScheme('light')`); Newsreader serif; warm cream/terracotta (`constants/Colors.ts`). Sentry in `_layout.tsx`.
- **Analytics:** PostHog (product analytics ONLY — Sentry owns crashes; no session replay, ever — see Sentry-replay stutter). ALL events go through `track()` in `lib/analytics.ts` (typed vocabulary), never `posthog.capture()` inline. PRIVACY RULE: two personal fields are deliberately copied to the PostHog *person* — the account email (`identifyUser`, signed-in only) and the onboarding first name; EVENTS stay event names + coarse props only — never free text (prayers, reflection answers, Ask questions, AI responses, notes, custom-journey titles/topics); book/chapter max, no verse-level refs. Identity = Supabase `user.id` for everyone incl. guests (`identifyUser` in `AuthContext`). Capture disabled in `__DEV__` (override: `EXPO_PUBLIC_POSTHOG_DEBUG=1`).
