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
