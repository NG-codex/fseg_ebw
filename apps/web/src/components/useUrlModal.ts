import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Modal reflected in the address (rule 9): `?detail=42`, `?nouveau=1`. Refreshing, sharing the link or
 * pressing "Back" reopens or closes the right modal.
 */
export function useUrlModal(param: string) {
  const [params, setParams] = useSearchParams();
  const value = params.get(param);
  const open = useCallback(
    (v: string = '1') =>
      setParams((p) => {
        const next = new URLSearchParams(p);
        next.set(param, v);
        return next;
      }),
    [param, setParams],
  );
  const close = useCallback(
    () =>
      setParams((p) => {
        const next = new URLSearchParams(p);
        next.delete(param);
        return next;
      }),
    [param, setParams],
  );
  return { value, opened: value !== null, open, close };
}
