import { useCallback, useState } from 'react';
import { useLastRead } from '@/lib/useLastRead';
import type { LastRead } from '@/lib/localDataStore';

// A pushed journey reader navigates independently of the mounted Bible tab.
export function useBibleReaderLocation(initialLocation?: LastRead): [LastRead, (next: LastRead) => void] {
  const [lastRead, setLastRead] = useLastRead();
  const [local, setLocal] = useState(initialLocation);
  const isolated = initialLocation !== undefined;
  const navigate = useCallback((next: LastRead) => {
    if (isolated) setLocal(next);
    else setLastRead(next);
  }, [isolated, setLastRead]);
  return [local ?? lastRead, navigate];
}
