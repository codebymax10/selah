import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '@/lib/AuthContext';
import { activateLocalDataScope } from '@/lib/localDataScope';
import {
  prepareUserDataSyncForScope,
  syncUserData,
} from '@/lib/userDataSync';
import ScopeTransitionVeil from '@/components/ScopeTransitionVeil';

let transitionQueue: Promise<void> = Promise.resolve();

/**
 * Auth state and persisted app state become visible atomically. During an
 * account change, all data-consuming descendants unmount while the previous
 * sync settles, the namespace changes, and the permanent account hydrates.
 */
export function LocalDataScopeGate({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const targetKey = authLoading
    ? null
    : user
      ? `${user.id}:${user.is_anonymous ? 'guest' : 'account'}`
      : 'signed-out';
  const [readyKey, setReadyKey] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || targetKey === null) {
      setReadyKey(null);
      return;
    }

    let cancelled = false;
    setReadyKey(null);
    const targetUserId = user?.id ?? null;
    const isPermanentAccount = !!user && user.is_anonymous !== true;

    const transition = async () => {
      await prepareUserDataSyncForScope(targetUserId);
      await activateLocalDataScope(targetUserId);
      if (isPermanentAccount && targetUserId) {
        await syncUserData(targetUserId, true);
      }
    };

    transitionQueue = transitionQueue.then(transition, transition);
    transitionQueue
      .then(() => {
        if (!cancelled) setReadyKey(targetKey);
      })
      .catch(error => {
        console.warn('[local data] scope transition failed', error);
        // Do not render against an uncertain namespace.
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, targetKey, user?.id, user?.is_anonymous]);

  // Atomic swap: descendants mount only once the namespace is ready. While the
  // transition settles, a branded veil covers the gap (instead of the bare white
  // window) and cross-fades away to reveal the destination beneath it.
  const ready = targetKey !== null && readyKey === targetKey;
  return (
    <View style={styles.fill}>
      {ready ? children : null}
      <ScopeTransitionVeil visible={!ready} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
