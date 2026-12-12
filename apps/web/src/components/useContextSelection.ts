import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Working context chosen in the selector (V45), reflected in the address so a link can be shared. */
export type ContextSelection = {
  formation?: string;
  semestre?: number;
  ue?: string;
  matiere?: string;
  session?: string;
};

const LEVELS: (keyof ContextSelection)[] = ['formation', 'semestre', 'ue', 'matiere', 'session'];

/**
 * Reads and writes the context in the query string (`?formation=…&semestre=1&ue=…&matiere=…&session=…`).
 * Changing a level clears the levels that depend on it (except the session, independent of the UE).
 */
export function useContextSelection() {
  const [params, setParams] = useSearchParams();
  const selection = useMemo<ContextSelection>(() => {
    const semestre = params.get('semestre');
    return {
      formation: params.get('formation') ?? undefined,
      semestre: semestre ? Number(semestre) : undefined,
      ue: params.get('ue') ?? undefined,
      matiere: params.get('matiere') ?? undefined,
      session: params.get('session') ?? undefined,
    };
  }, [params]);

  const select = useCallback(
    (partial: ContextSelection, clearDependents = true) =>
      setParams(
        (p) => {
          const next = new URLSearchParams(p);
          const firstChanged = LEVELS.findIndex((level) => level in partial);
          if (clearDependents && firstChanged >= 0)
            for (const level of LEVELS.slice(firstChanged + 1))
              if (!(level in partial) && level !== 'session') next.delete(level);
          for (const [key, value] of Object.entries(partial)) {
            if (value === undefined || value === null || value === '') next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  return { selection, select };
}
