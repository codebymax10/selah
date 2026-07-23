export const PENDING_LOCAL_DATA_SCOPE = 'pending';
export const LOCAL_DATA_KEY_PREFIX = 'selah_local_v1';

export function localDataScopeName(userId: string | null): string {
  return userId ? `user:${userId}` : PENDING_LOCAL_DATA_SCOPE;
}

export function scopedLocalDataKey(baseKey: string, scope: string): string {
  return `${LOCAL_DATA_KEY_PREFIX}:${encodeURIComponent(scope)}:${baseKey}`;
}

export function localDataUserId(scope: string): string | null {
  return scope.startsWith('user:') ? scope.slice('user:'.length) : null;
}

export function shouldTransferPendingData(
  previousScope: string,
  targetUserId: string | null,
  targetAlreadyOwnsData: boolean,
): boolean {
  return (
    previousScope === PENDING_LOCAL_DATA_SCOPE
    && targetUserId !== null
    && !targetAlreadyOwnsData
  );
}

/**
 * A guest session is minted at FIRST LAUNCH, before onboarding renders, so the
 * mere existence of a session no longer proves a provider sign-in succeeded.
 * Only a permanent (non-anonymous) account may stand in for the onboarding
 * completion write that a failed upgrade never reached.
 */
export function hasPermanentAccount(
  user: { is_anonymous?: boolean } | null | undefined,
): boolean {
  return !!user && user.is_anonymous !== true;
}

export function resolveOnboardingCompleted(
  explicitlyCompleted: boolean,
  hasProfile: boolean,
  completionPending: boolean,
  permanentAccount: boolean,
): boolean {
  // A finished profile is staged before OAuth so it can move into the new
  // account namespace. It completes the gate once a real account exists even if
  // the OS recreated the app while returning from the provider and the original
  // onboarding callback never resumed. A restored guest session is NOT that
  // account: an upgrade that failed must leave the reader on onboarding.
  if (completionPending) return permanentAccount && hasProfile;
  return explicitlyCompleted || hasProfile;
}
