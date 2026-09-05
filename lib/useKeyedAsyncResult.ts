import { useCallback, useRef, useState } from 'react';
import { useLocalDataOwner } from '@/lib/useLocalDataOwner';

export function useKeyedAsyncResult(key: string) {
  const isCurrent = useLocalDataOwner();
  const request = useRef({ key, generation: 0 });
  if (request.current.key !== key) {
    request.current = { key, generation: request.current.generation + 1 };
  }
  const [state, setState] = useState<{
    key: string; generation: number; value: string | null; loading: boolean; error: string | null;
  }>({ key, generation: 0, value: null, loading: false, error: null });

  const reset = useCallback(() => {
    request.current.generation += 1;
    setState({ ...request.current, value: null, loading: false, error: null });
  }, []);

  const run = async (generate: () => Promise<string>, fallback: string) => {
    const generation = ++request.current.generation;
    const ownsRequest = () => isCurrent() && request.current.key === key && request.current.generation === generation;
    setState({ key, generation, value: null, loading: true, error: null });
    try {
      const value = await generate();
      if (!ownsRequest()) return false;
      setState({ key, generation, value, loading: false, error: null });
      return true;
    } catch (error) {
      if (ownsRequest()) setState({ key, generation, value: null, loading: false, error: error instanceof Error ? error.message : fallback });
      return false;
    }
  };

  const matches = state.key === key && state.generation === request.current.generation;
  return {
    value: matches ? state.value : null,
    loading: matches && state.loading,
    error: matches ? state.error : null,
    reset, run,
  };
}
