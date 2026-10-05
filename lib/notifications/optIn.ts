export type NotificationOptInOutcome = 'enabled' | 'denied' | 'error';

export async function enableNotificationsIfPermitted(
  requestPermission: () => Promise<boolean>,
  setEnabled: (enabled: boolean) => void,
): Promise<NotificationOptInOutcome> {
  try {
    const granted = await requestPermission();
    setEnabled(granted);
    return granted ? 'enabled' : 'denied';
  } catch {
    setEnabled(false);
    return 'error';
  }
}

// The reminder preference is ACCOUNT-wide (it syncs), but the OS permission is
// per device. A device without permission shows and treats reminders as off
// WITHOUT writing that back — writing it synced "off" to the reader's other
// phones (an iOS reader opening Account on a fresh Android install silently
// lost their iPhone reminders) — and stays eligible for the opt-in prompt.
// permissionGranted null = not known yet: trust the preference.
export function effectiveNotificationPreference(
  preference: 'off' | 'daily',
  permissionGranted: boolean | null,
): 'off' | 'daily' {
  return preference === 'daily' && permissionGranted === false ? 'off' : preference;
}
