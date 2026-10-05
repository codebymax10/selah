import { parseWidgetLink } from '@/lib/widgets/widgetLinks';
import { setPendingWidgetTarget } from '@/lib/widgets/pendingWidgetTarget';

// Every incoming URL passes through here before Expo Router routes it. Widget
// taps (bibleapp://widget/…) are not routes: park the target for WidgetGate
// (app/_layout.tsx), which acts once the route gate has settled — exactly like a
// notification tap. A cold launch starts at the root like any normal launch (the
// gate then routes); a warm tap returns an empty href, which Expo Router drops,
// so the reader stays put until WidgetGate navigates. Every other URL (the OAuth
// callback) passes through untouched. Must never throw — see NativeIntent docs.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  try {
    const target = parseWidgetLink(path);
    if (target) {
      setPendingWidgetTarget(target);
      return initial ? '/' : '';
    }
  } catch {
    // fall through to the untouched path
  }
  return path;
}
