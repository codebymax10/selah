import { useEffect, useRef } from 'react';
import { captureLocalDataOwner } from '@/lib/localDataScope';

export function useLocalDataOwner(): () => boolean {
  const mounted = useRef(true);
  const owner = useRef(captureLocalDataOwner());
  const isCurrent = useRef(() => mounted.current && owner.current());
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  return isCurrent.current;
}
