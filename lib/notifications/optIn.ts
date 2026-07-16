export type NotificationOptInOutcome = 'enabled' | 'denied' | 'error';
export type NotificationPermissionReconcileOutcome = 'unchanged' | 'disabled' | 'error';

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

export async function disableNotificationsIfPermissionMissing(
  enabled: boolean,
  hasPermission: () => Promise<boolean>,
  setEnabled: (enabled: boolean) => void,
): Promise<NotificationPermissionReconcileOutcome> {
  if (!enabled) return 'unchanged';

  try {
    if (await hasPermission()) return 'unchanged';
    setEnabled(false);
    return 'disabled';
  } catch {
    return 'error';
  }
}
