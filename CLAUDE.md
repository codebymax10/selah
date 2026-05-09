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
