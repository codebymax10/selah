# CLAUDE.md

A Bible companion that guides you through Scripture — with explanations, reflection, and saved insights as you read.

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Run on iOS (requires Xcode 26+ — use this, not `expo start`)
npx expo run:ios

# Run on Android
npx expo run:android

# Type check
npx tsc --noEmit

# Lint
npx expo lint

# After adding/modifying any Swift native module, re-link from ios/ directory:
cd ios && pod install
```

> **Note:** This project has a custom native module (`modules/liquid-glass`) and a generated `ios/` directory. `expo start` / Expo Go will NOT work — always use `expo run:ios`.

## File Map

```
app/
  _layout.tsx          — Root layout: providers + fonts + AuthProvider + auth gate (useProtectedRoute)
  index.tsx            — Blank splash (no routing; the gate decides)
  onboarding.tsx       — First-run personalization; calls completeOnboarding() to hand off to the gate
  (auth)/
    _layout.tsx        — Stack for the signed-out gate
    sign-in.tsx        — Apple / Google OAuth + "Continue as guest" (editorial style)
  (tabs)/
    _layout.tsx        — Tab layout: native tab bar on iOS, LiquidGlassTabBar on Android
    index.tsx          — Home screen
    bible.tsx          — Main Bible reading screen (most complex file)
    study.tsx          — Library screen (saved highlights/notes/reflections/insights)
    account.tsx        — Account: identity, reading stats, rhythm, settings, sign out

components/ui/
  LiquidGlassTabBar.tsx — Android floating-pill tab bar

constants/
  Colors.ts            — Light/dark color tokens
  BibleBooks.ts        — 66-book list with chapter counts and URL-safe IDs

lib/
  supabase.ts          — Supabase client (AsyncStorage session, PKCE, AppState auto-refresh)
  AuthContext.tsx      — AuthProvider + useAuth (session, OAuth sign-in, sign-out, display name)
  GateContext.tsx      — GateProvider + useGate (onboarded/guest state + the routing state machine inputs)
  bibleApi.ts          — fetch + in-memory cache for bible-api.com
  useLastRead.ts       — iOS Settings persistence for last-read book/chapter
  useTranslation.ts    — iOS Settings persistence for chosen translation
  useOnboardingProfile.ts — AsyncStorage onboarding profile (name/reason/needs/style/goal) + update helper

modules/liquid-glass/
  index.ts             — JS exports: LiquidGlassView + NativeTabBar
  ios/
    LiquidGlassModule.swift   — Expo module registering LiquidGlassView props
    LiquidGlassView.swift     — UIVisualEffectView wrapper (UIGlassEffect on iOS 26, UIBlurEffect fallback)
    NativeTabBarModule.swift  — Expo module exposing install/setSelectedIndex/setVisible + onTabPress event
    NativeTabBarManager.swift — Singleton managing UITabBarController overlay
```

## Architecture

### Navigation

- **Expo Router v6** file-based routing. Root layout renders a `<Stack>`; `app/index.tsx` is a splash that, **once a session exists**, redirects to `/(tabs)` (onboarded) or `/onboarding`.
- Tab layout installs the native tab bar on iOS; falls back to `LiquidGlassTabBar` on Android.

### Authentication (Supabase) + routing state machine

- **One gate, three states.** `app/_layout.tsx` wraps the tree in `AuthProvider` (`lib/AuthContext.tsx`) → `GateProvider` (`lib/GateContext.tsx`) and runs `useProtectedRoute`, the single place every redirect happens:
  - **not onboarded** → `/onboarding` (personalization always comes first, signed in or not)
  - **onboarded, no session and not guest** → `/(auth)/sign-in`
  - **onboarded + (session or guest)** → `/(tabs)`
    The root renders a blank screen while auth + gate state hydrate, so no wrong screen flashes. `app/index.tsx` is now just a blank splash — it does no routing.
- **Guest mode = a real Supabase _anonymous_ session.** The sign-in screen's subtle "Continue as guest" calls `GateContext.continueAsGuest()` → `supabase.auth.signInAnonymously()`. This gives guests a real `user.id` + access token, so the AI proxy and per-user sync work unchanged, and a later account can link in place. `guest` is derived from `useAuth().isGuest` (`user.is_anonymous`), not a local flag — `session`/`user` are truthy for guests too, so use **`isSignedIn` / `isGuest`** to tell a guest from a real account. `exitGuest()` signs the anonymous user out (the gate routes back to sign-in). `completeOnboarding()` / `restartOnboarding()` flip the onboarded state. **Requires "Allow anonymous sign-ins" enabled in the Supabase dashboard.**
- **Guest → account upgrade preserves data.** `useAuth().createAccount(provider)` calls `supabase.auth.linkIdentity()` so the same `user.id` is kept (journey, library, AI usage all carry over). Falls back to a normal sign-in when there's no guest session or the identity already belongs to another account. Currently Google-only (Apple is parked).
- **Guest AI limits.** Guests get a small lifetime taste of each AI feature, then a "create a free account" prompt. The **edge function is the single source of truth** (`GUEST_LIMITS` in `supabase/functions/openrouter-chat/index.ts`, enforced via the `consume_ai_quota`/`release_ai_quota` RPCs + `ai_usage` table only for `user.is_anonymous`). Each AI call passes a `feature` label (`lib/openRouterProxy.ts` → `AiFeature`). A `GUEST_LIMIT` response throws `GuestLimitError` and fires the app-wide `<AccountUpsellModal>` via the `lib/accountUpsell.ts` channel. Permanent accounts are never metered.
- **Screens hand off to the gate, never navigate themselves:** `onboarding.tsx` calls `completeOnboarding()` (not `router.replace`); sign-in relies on the session/guest change to trigger the redirect; Account's "Restart setup" calls `restartOnboarding()`.
- **OAuth via web flow**, not native SDKs (keeps the generated `ios/` free of entitlement/Info.plist edits — see Prebuild note). `signInWith{Apple,Google}` call `supabase.auth.signInWithOAuth({ skipBrowserRedirect: true })`, open `WebBrowser.openAuthSessionAsync` against `Linking.createURL('/auth/callback')`, then `exchangeCodeForSession(queryParams.code)` (PKCE). Native `expo-apple-authentication` is a deferred follow-up for App Store guideline 4.8.
- **Client:** `lib/supabase.ts` — `createClient` with `AsyncStorage` persistence, PKCE, `detectSessionInUrl: false`, and an `AppState` auto-refresh toggle. Requires `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env`; the Supabase project must enable Apple+Google providers and allow-list the `bibleapp://auth/callback` redirect.
- **Display name:** edited on the Account screen; written to the **local onboarding profile** (what Home reads) and mirrored to Supabase `user_metadata.full_name`. `useAuth().displayName` derives from `user_metadata` → email.

### Fonts

`app/_layout.tsx` loads **Source Serif 4** (`SourceSerif4_400Regular`, `SourceSerif4_600SemiBold`) via `@expo-google-fonts/source-serif-4`. No load guard — system font shows briefly until ready.

### Native Tab Bar (iOS only)

The tab bar is a real `UITabBarController` overlaid on top of React Native — NOT a custom React Native component. This gives the authentic iOS 26 Liquid Glass floating-pill appearance.

- **`modules/liquid-glass/ios/NativeTabBarModule.swift`** — Expo module exposing `install(tabs)`, `setSelectedIndex(index)`, and `setVisible(visible, animated)` functions + `onTabPress` event.
- **`modules/liquid-glass/ios/NativeTabBarManager.swift`** — Singleton that creates `UITabBarController`, adds it as a child VC of the RN root with a `PassthroughView` overlay so touches on the content area fall through to React Native.
- **`app/(tabs)/_layout.tsx`** — Calls `NativeTabBar.install()` on mount, listens for `onTabPress` and calls `router.push()`, and syncs `selectedIndex` when React Navigation's segments change.

#### How the Liquid Glass appearance works

iOS 26 redesigned `UITabBarController` to render the floating pill with `UIGlassEffect` material internally. By instantiating a real `UITabBarController` (even with dummy/transparent child view controllers), the app gets Apple's native Liquid Glass for free — no custom glass rendering needed.

#### How to detect tab taps — use the delegate, not KVO

iOS 26 redesigned `UITabBarController` internals to use `UITab`/`UITabGroup` objects. When the user taps a tab, selection goes through new internal code paths that do **not** reliably update `selectedIndex` in a way that triggers KVO. Always use `UITabBarControllerDelegate` instead:

```swift
// CORRECT — fires reliably on iOS 26
class NativeTabBarManager: NSObject, UITabBarControllerDelegate {
    func tabBarController(_ tabBarController: UITabBarController, didSelect viewController: UIViewController) {
        guard !isSettingProgrammatically,
              let index = tabBarController.viewControllers?.firstIndex(of: viewController) else { return }
        onTabPress?(index)
    }
}
// Set tbc.delegate = self after creating the UITabBarController.
```

```swift
// BROKEN on iOS 26 — KVO on selectedIndex does not fire when user taps a tab
tbc.observe(\.selectedIndex, ...) { ... }
```

#### Preventing a selection loop

When JS navigation changes tabs (via deep link / back nav), `setSelectedIndex` is called from JS. This would re-trigger the delegate and cause a loop. Guard against it with a flag:

```swift
func setSelectedIndex(_ index: Int) {
    isSettingProgrammatically = true
    tbc.selectedIndex = index
    isSettingProgrammatically = false
}

func tabBarController(_ tabBarController: UITabBarController, didSelect viewController: UIViewController) {
    guard !isSettingProgrammatically else { return }
    // ...
}
```

#### PassthroughView

The `UITabBarController` is overlaid on the full screen. A `PassthroughView` (a `UIView` subclass that returns `nil` from `hitTest` for itself but passes through hits on its subviews) is used as the container so that touches on the content area fall through to React Native instead of being swallowed by the overlay.

### Android Tab Bar (`LiquidGlassTabBar`)

Floating pill for Android built with Reanimated + expo-blur. Fixed `PILL_WIDTH = 340`, 4 equal `TAB_WIDTH` slots. Each tab is a `TabItem` component (hooks can't be called inside `.map()`). Animated opacity + scale on active tab, outline/filled icon swap, haptic feedback on press.

### LiquidGlass Native View

A separate React Native view component (`<LiquidGlassView>`) that wraps `UIGlassEffect` (iOS 26) / `UIBlurEffect` (fallback). Used for custom glass surfaces — currently not used in the tab bar since the native `UITabBarController` provides its own glass material.

Props: `cornerRadius`, `glassStyle` (`"regular"` | `"clear"`), `tintColor`, `interactive`.

### Local Native Module (`modules/liquid-glass/`)

This is a local Expo module (not an npm package). It follows Expo's autolinking conventions:

- `expo-module.config.json` — declares `LiquidGlassModule` and `NativeTabBarModule`
- `ios/LiquidGlass.podspec` — **must be in the `ios/` subdirectory** (autolinking's `listFilesInDirectories` only scans subdirectories, not the module root)
- Both Swift modules are registered in `ExpoModulesProvider.swift` (auto-generated during `pod install`)

After any change to `expo-module.config.json` or adding Swift files, run `pod install` from `ios/` and then `expo run:ios`.

### Color System

Warm cream / terracotta amber palette in `constants/Colors.ts` with `light` and `dark` keys. Always use `Colors[useColorScheme() ?? 'light']`, never hardcode hex values. Use `typeof Colors[keyof typeof Colors]` as the prop type when passing `colors` to a component.

Key tokens: `background`, `surface`, `text`, `textSecondary`, `accent` (terracotta `#C4834A`/`#D4956A`), `accentSubtle`, `tabBarBg`, `tabBarBorder`, `iconActive`, `iconInactive`.

### Bible Books (`constants/BibleBooks.ts`)

- 66 books, 39 OT / 27 NT. `OLD_TESTAMENT` and `NEW_TESTAMENT` are pre-filtered arrays.
- `BibleBook.id` is URL-safe (lowercase, spaces → `+`). Always use `book.id` for API calls and route params, never `book.name`.
- `BibleBook.chapters` is the authoritative chapter count used for navigation bounds checking.

### Bible API (`lib/bibleApi.ts`)

- Endpoint: `https://bible-api.com/{bookId}+{chapter}?translation={translation}`
- In-memory `Map` cache keyed by `bookId:chapter:translation`, cleared on restart. `hasCachedChapter()` skips the loading spinner when data is already cached.
- Adjacent chapters are pre-fetched after a chapter loads for instant swipe navigation.
- Supported translations: `'kjv'` and `'web'`.

### Persistence (`lib/useLastRead.ts`, `lib/useTranslation.ts`)

Both use React Native `Settings` (iOS NSUserDefaults). **Android: not persisted — always returns defaults.**

- `useLastRead` — stores `bible_last_book` + `bible_last_chapter`, defaults to Genesis 1.
- `useTranslation` — stores `bible_translation`, defaults to `'kjv'`.

### Bible Screen (`app/(tabs)/bible.tsx`)

The most complex file. Key patterns:

- **Verse selection**: `selectedVerses` (state, drives rendering) + `selectedVersesRef` (ref `Set<number>`, read in callbacks to avoid stale closures) stay in sync.
- **Highlights**: `highlights: Record<number, string>` maps verse → hex color. `VerseRow` uses `onTextLayout` to measure lines and draws absolute-positioned color rectangles behind the text. Cleared on chapter change.
- **Swipe navigation**: `Gesture.Pan()` with `activeOffsetX: [-15,15]` / `failOffsetY: [-10,10]`. Threshold 60px or 500px/s. View rubber-bands at 0.3× during gesture, snaps back with `withTiming`.
- **Tab bar hide/show**: Hidden on scroll-down (`dy > 10`), restored on scroll-up (`dy < -8`) and on screen focus. `tabBarShown` ref avoids redundant calls. Also hidden while popup is open — `tabBarWasShown` captures state before popup opens so it knows whether to restore on close.
- **Popup**: `popupAnim` shared value (`0`=hidden, `1`=visible) drives `translateY`. `pointerEvents="none"` when hidden. `popupOpenRef` tracks open state inside callbacks.
- **Book picker**: Two-level modal — book `SectionList` → chapter `FlatList` (6 columns). `pickerBook === null` shows book list.

### Prebuild

The `ios/` and `android/` directories are **gitignored and generated** (Continuous Native Generation) — they are not committed. `modules/liquid-glass/` is the only custom native code that's tracked, and it survives regeneration via autolinking; config-plugin-driven native setup (Sentry, splash, etc.) is reapplied from `app.json` on each prebuild. Avoid `npx expo prebuild --clean`: it regenerates the native projects, so any change made **by hand** directly inside `ios/` (rather than via a config plugin or the local module) would be lost. After adding or removing a native dependency, run `pod install` from `ios/` (or just `npx expo run:ios`).
