import { useEffect, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';

/**
 * The color scheme a veil was born in, held for as long as it stays visible.
 *
 * The loading veils sit opaque over the exact moments the app's light-lock
 * changes (lib/useAppearance.ts): sign-in → tabs lifts it, sign-out → sign-in
 * re-engages it. A veil that followed the live scheme would flip cream↔dark
 * while fully opaque, then fade into a destination of the same colour. Pinning
 * the scheme it appeared with turns that into one motion: the veil fades from
 * the theme the reader was in to the theme they are going to.
 */
export function useFrozenScheme(visible: boolean): 'light' | 'dark' {
  const live = useColorScheme() ?? 'light';
  const liveRef = useRef(live);
  const [frozen, setFrozen] = useState(live);
  useEffect(() => {
    liveRef.current = live;
  }, [live]);
  // Declared after the ref effect so it reads this render's live value.
  useEffect(() => {
    if (visible) setFrozen(liveRef.current);
  }, [visible]);
  return visible ? frozen : live;
}
