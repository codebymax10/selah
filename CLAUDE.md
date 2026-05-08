# CLAUDE.md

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

## Architecture

### Navigation
- **Expo Router v6** with file-based routing. Entry point is `expo-router/entry`.
- Root layout (`app/_layout.tsx`) wraps everything in `GestureHandlerRootView` + `SafeAreaProvider` and renders a `<Stack>`.
- `app/index.tsx` is just a redirect to `/(tabs)`.
- Tab screens live in `app/(tabs)/`. The tab layout (`app/(tabs)/_layout.tsx`) installs the native tab bar on iOS; on Android it falls back to the custom JS `LiquidGlassTabBar`.

### Native Tab Bar (iOS only)
The tab bar is a real `UITabBarController` overlaid on top of React Native — NOT a custom React Native component. This gives the authentic iOS 26 Liquid Glass floating-pill appearance.

- **`modules/liquid-glass/ios/NativeTabBarModule.swift`** — Expo module exposing `install(tabs)` and `setSelectedIndex(index)` functions + `onTabPress` event.
- **`modules/liquid-glass/ios/NativeTabBarManager.swift`** — Singleton that creates `UITabBarController`, adds it as a child VC of the RN root with a `PassthroughView` overlay so touches on the content area fall through to React Native.
- **`app/(tabs)/_layout.tsx`** — Calls `NativeTabBar.install()` on mount, listens for `onTabPress` and calls `router.push()`, and syncs `selectedIndex` when React Navigation's segments change.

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
`constants/Colors.ts` exports a `Colors` object with `light` and `dark` keys. All screens and components consume this directly with `useColorScheme()`. The palette is warm cream / terracotta amber.

### Prebuild
The `ios/` directory is generated via `npx expo prebuild` and committed. Do not run prebuild again unless intentionally regenerating the native project — it will overwrite manual native changes (though the `modules/liquid-glass/` local module survives since it's auto-linked).
