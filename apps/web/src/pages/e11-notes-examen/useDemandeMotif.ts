import { useCallback, useState } from 'react';

/** Correction of a saved mark awaiting its motif: "AN-0003: 9,5 → 10". */
export type Correction = { cle: string; libelle: string; avant: string; apres: string };

export type DemandeMotif = {
  corrections: Correction[];
  /** Saves the corrections with the motif; rejecting keeps the modal open with the error. */
  enregistrer: (motif: string) => Promise<void>;
  /** Closes the modal: true once saved, false when the user gave up. */
  terminer: (fait: boolean) => void;
};

/**
 * Correction of a value already saved from a bulk-entry grid (rule 9, exception of the grids): the grid saves new
 * marks at once, while corrections wait for a motif typed in a modal. `demander` resolves when the modal closes.
 */
export function useDemandeMotif() {
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const demander = useCallback(
    (corrections: Correction[], enregistrer: (motif: string) => Promise<void>) =>
      new Promise<boolean>((resolve) =>
        setDemande({
          corrections,
          enregistrer,
          terminer: (fait) => {
            setDemande(null);
            resolve(fait);
          },
        }),
      ),
    [],
  );
  return { demande, demander };
}
