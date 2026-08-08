import { useEffect, useState } from 'react';
import { getSyncState, subscribeSyncState, type SyncState } from '@/lib/userDataSync';

/** Live view of the background user-data sync (status + last-synced time). */
export function useSyncStatus(): SyncState {
  const [state, setState] = useState<SyncState>(getSyncState);
  useEffect(() => subscribeSyncState(setState), []);
  return state;
}
