// Some Android OEM builds (seen on ColorOS / Oppo A16, Android 11) report a 0 top
// window inset to react-native-safe-area-context, which collapses every screen's
// status-bar padding and lets content draw under the system icons. The OS-resource
// status bar height is reliable on those devices, so use it as a floor.
export function flooredTopInset(
  reportedTop: number,
  statusBarHeight: number | undefined,
  isAndroid: boolean,
): number {
  if (!isAndroid) return reportedTop;
  return Math.max(reportedTop, statusBarHeight ?? 0);
}
