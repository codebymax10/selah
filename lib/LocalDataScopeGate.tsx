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
  const [initialScopeReady, setInitialScopeReady] = useState(false);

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
        if (!cancelled) {
          setReadyKey(targetKey);
          setInitialScopeReady(true);
        }
      })
      .catch(error => {
        console.warn('[local data] scope transition failed', error);
        // Do not render against an uncertain namespace.
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, targetKey, user?.id, user?.is_anonymous]);

  // Atomic swap: descendants mount only once the namespace is ready. The native
  // launch splash already covers the initial activation, so don't add a second
  // branded loading surface before the first screen. Later account changes use
  // the veil while the namespace swaps and remote data settles.
  const ready = targetKey !== null && readyKey === targetKey;
  return (
    <View style={styles.fill}>
      {ready ? children : null}
      {initialScopeReady ? <ScopeTransitionVeil visible={!ready} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
