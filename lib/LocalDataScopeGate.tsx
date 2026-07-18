import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '@/lib/AuthContext';
import { activateLocalDataScope } from '@/lib/localDataScope';
import {
  prepareUserDataSyncForScope,
  syncUserData,
} from '@/lib/userDataSync';
import { reconcileJourney } from '@/lib/journeySync';
import { primeLocalDataSnapshots } from '@/lib/primeLocalData';
import ScopeTransitionVeil from '@/components/ScopeTransitionVeil';
import { Colors } from '@/constants/Colors';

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
        // Journeys have their own conflict-aware sync path. Settle both stores
        // under the same veil so the Home hero cannot swap after reveal.
        await Promise.all([
          syncUserData(targetUserId, true),
          reconcileJourney(targetUserId).catch(error => {
            console.warn('[journey] handoff reconciliation failed', error);
          }),
        ]);
      }
      // Snapshot only after the namespace and any remote merge are final. The
      // destination can then mount once with its real profile, journey, streak,
      // and library instead of empty/default cards that refill after paint.
      await primeLocalDataSnapshots();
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
  // This view remains mounted while account-scoped descendants are swapped.
  // A real background prevents Android's window/stack white from showing even
  // if the transition veil and the next tree commit on adjacent frames.
  fill: { flex: 1, backgroundColor: Colors.light.launchBackground },
});
