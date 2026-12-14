import type { CopieAnonyme } from '@fseg/contrats';
import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client';
import { enregistrerNoteExamen, useRechargerNotes } from '../../api/evaluations';
import type { GridChange } from '../../components/GrilleSaisie';
import { formatNote } from '../../i18n/formats';
import { planifierNote, type PlanNote } from './planNotesExamen';
import { SaisiesEnCours } from './saisieNotes';
import { useDemandeMotif } from './useDemandeMotif';

/**
 * Saving of the exam-mark grid (É-11): new marks are saved at once (`PUT /copies/{id}/note`, version 0);
 * corrections of saved marks wait for a motif typed in a modal. A version conflict shows the "Reload" banner.
 */
export function useSaisieNotesExamen(epreuveId: string | undefined, copies: CopieAnonyme[]) {
  const { t } = useTranslation();
  const recharger = useRechargerNotes();
  const { demande, demander } = useDemandeMotif();
  const [erreur, setErreur] = useState<unknown>(null);
  const [perimee, setPerimee] = useState(false);
  // Changing the key remounts the grid: typed values are dropped (correction cancelled or saved).
  const [generation, setGeneration] = useState(0);
  const saisies = useRef(new SaisiesEnCours());
  const dernierChamp = useRef<string | null>(null);
  const parId = useMemo(() => new Map(copies.map((c) => [c.id, c])), [copies]);

  const decrire = useCallback(
    (absent: boolean, note: string | null | undefined) => (absent ? t('e11.presence.ABSENT') : formatNote(note)),
    [t],
  );

  const reinitialiser = useCallback(() => {
    saisies.current.clear();
    setGeneration((g) => g + 1);
  }, []);

  // After a remount, the focus goes back to the cell the operator was typing in.
  useEffect(() => {
    if (generation === 0 || !dernierChamp.current) return;
    const champ = document.querySelector<HTMLElement>(`[aria-label="${CSS.escape(dernierChamp.current)}"]`);
    champ?.focus();
  }, [generation]);

  const onSave = useCallback(
    async (changes: GridChange[]) => {
      const plans = changes.flatMap((c) => {
        const copie = parId.get(c.rowId);
        const plan = copie ? planifierNote(copie, c.values) : null;
        return plan ? [plan] : [];
      });
      const enregistrer = (p: PlanNote, motif?: string) =>
        enregistrerNoteExamen(p.copie.id, motif ? { ...p.body, motif } : p.body);
      try {
        await Promise.all(plans.filter((p) => !p.correction).map((p) => enregistrer(p)));
        const corrections = plans.filter((p) => p.correction);
        if (corrections.length > 0) {
          await demander(
            corrections.map((p) => ({
              cle: p.copie.id,
              libelle: p.copie.numeroAnonymat,
              avant: decrire(p.copie.absent, p.copie.note),
              apres: decrire(p.body.absent, p.body.note),
            })),
            async (motif) => {
              await Promise.all(corrections.map((p) => enregistrer(p, motif)));
            },
          );
          reinitialiser();
        }
        setErreur(null);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'VERSION_PERIMEE') setPerimee(true);
        else setErreur(e);
        throw e;
      } finally {
        await recharger(epreuveId);
      }
    },
    [parId, demander, decrire, reinitialiser, recharger, epreuveId],
  );

  return {
    onSave,
    demande,
    erreur,
    perimee,
    generation,
    saisies: saisies.current,
    /** Remembers the last focused cell (restored after a remount). */
    suivreFocus: (e: FocusEvent<HTMLElement>) => {
      dernierChamp.current = e.target.getAttribute('aria-label');
    },
    /** "Reload" of the version-conflict banner: fresh data and an empty grid. */
    recharger: async () => {
      setPerimee(false);
      await recharger(epreuveId);
      reinitialiser();
    },
  };
}
