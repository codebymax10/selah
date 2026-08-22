import React, { useEffect, useState } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import * as Sentry from '@sentry/react-native';
import { useAuth } from '@/lib/AuthContext';
import { activateLocalDataScope } from '@/lib/localDataScope';
import {
  prepareUserDataSyncForScope,
  syncUserData,
} from '@/lib/userDataSync';
import { reconcileJourney } from '@/lib/journeySync';
import { primeLocalDataSnapshots } from '@/lib/primeLocalData';
import ScopeTransitionVeil from '@/components/ScopeTransitionVeil';
import RecoveryScreen from '@/components/RecoveryScreen';
import { Colors } from '@/constants/Colors';

let transitionQueue: Promise<void> = Promise.resolve();

// A scope transition can fail on a transient device condition (AsyncStorage
// under pressure, a network stall mid-sync). Retry quietly before showing the
// reader anything — these usually pass on the second attempt.
const RETRY_DELAYS_MS = [400, 1200];

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Auth state and persisted app state become visible atomically. During an
 * account change, all data-consuming descendants unmount while the previous
 * sync settles, the namespace changes, and the permanent account hydrates.
 */
export function LocalDataScopeGate({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme() ?? 'light';
  const { user, loading: authLoading } = useAuth();
  const targetKey = authLoading
    ? null
    : user
      ? `${user.id}:${user.is_anonymous ? 'guest' : 'account'}`
      : 'signed-out';
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const [initialScopeReady, setInitialScopeReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (authLoading || targetKey === null) {
      setReadyKey(null);
      setFailed(false);
      return;
    }

    let cancelled = false;
    setReadyKey(null);
    setFailed(false);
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

    // Each attempt re-enters the shared queue, so a retry can never overlap the
    // transition of a scope change that arrived in the meantime.
    const runWithRetries = async () => {
      for (let attempt = 0; ; attempt += 1) {
        try {
          transitionQueue = transitionQueue.then(transition, transition);
          await transitionQueue;
          return;
        } catch (error) {
          if (cancelled || attempt >= RETRY_DELAYS_MS.length) throw error;
          console.warn('[local data] scope transition failed; retrying', error);
          await wait(RETRY_DELAYS_MS[attempt]);
        }
      }
    };

    runWithRetries()
      .then(() => {
        if (!cancelled) {
          setReadyKey(targetKey);
          setInitialScopeReady(true);
        }
      })
      .catch(error => {
        // A superseded transition (another account arrived) is not a failure.
        if (cancelled) return;
        console.warn('[local data] scope transition failed', error);
        Sentry.captureException(error);
        // Still do not render against an uncertain namespace — but this gate
        // wraps the navigator that releases the launch splash, so failing
        // silently here left the app dead on the splash with reinstall as the
        // only way out. Hand the reader an explicit way to try again.
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, targetKey, user?.id, user?.is_anonymous, retryToken]);

  // Atomic swap: descendants mount only once the namespace is ready. The native
  // launch splash already covers the initial activation, so don't add a second
  // branded loading surface before the first screen. Later account changes use
  // the veil while the namespace swaps and remote data settles.
  const ready = targetKey !== null && readyKey === targetKey;
  return (
    <View style={[styles.fill, { backgroundColor: Colors[scheme].launchBackground }]}>
      {ready ? children : null}
      {initialScopeReady ? <ScopeTransitionVeil visible={!ready} /> : null}
      {!ready && failed ? (
        // Above the veil: on an account switch the veil is already opaque, and
        // on a cold launch there is nothing underneath at all.
        <View style={StyleSheet.absoluteFill}>
          <RecoveryScreen
            title="We couldn't open your reading"
            body="Something on this device interrupted us. Your highlights, notes, and reading are safe."
            onAction={() => setRetryToken(token => token + 1)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // This view remains mounted while account-scoped descendants are swapped.
  // A real background prevents Android's window/stack white from showing even
  // if the transition veil and the next tree commit on adjacent frames.
  fill: { flex: 1 },
});
