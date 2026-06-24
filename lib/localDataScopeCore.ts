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
