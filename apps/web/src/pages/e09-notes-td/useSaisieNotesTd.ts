import type { GrilleNotesTd, LigneNoteTd } from '@fseg/contrats';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { ApiError } from '../../api/client';
import { corrigerNoteTd, enregistrerNotesTd, evaluationsKeys } from '../../api/evaluations';
import type { GridChange } from '../../components/GrilleSaisie';
import { useDemandeMotif } from '../e11-notes-examen/useDemandeMotif';
import { planifierNoteTd, valeurCellule, type PlanNoteTd } from './planNotesTd';

type Enregistrement = { ligne: LigneNoteTd; plan: Extract<PlanNoteTd, { type: 'enregistrer' }> };

/**
 * Saving of the TD grid (É-09): the changed rows are saved together (`PUT …/notes-td`, one transaction); changing a saved value is a correction that
 * waits for a motif typed in a modal (version + 1). After validation, the examinations officer corrects through
 * `…/corriger` (F-18 V). A version conflict shows "Reload".
 */
export function useSaisieNotesTd(grille: GrilleNotesTd | undefined) {
  const client = useQueryClient();
  const { demande, demander } = useDemandeMotif();
  const [erreur, setErreur] = useState<unknown>(null);
  const [perimee, setPerimee] = useState(false);
  const [generation, setGeneration] = useState(0);
  const matiereId = grille?.matiere.id;
  const mode = grille?.matiere.modeTd ?? 'PRESENCE_ET_CC';
  const parId = useMemo(() => new Map((grille?.lignes ?? []).map((l) => [l.inscriptionId, l])), [grille]);

  const recharger = useCallback(
    () =>
      Promise.all([
        client.invalidateQueries({ queryKey: evaluationsKeys.notesTd(matiereId) }),
        client.invalidateQueries({ queryKey: ['notes-td'] }),
      ]),
    [client, matiereId],
  );

  const decrire = useCallback(
    (presence: string | null | undefined, cc: string | null | undefined) =>
      mode === 'CC_SEUL' ? valeurCellule(cc) : `${valeurCellule(presence) || '—'} + ${valeurCellule(cc) || '—'}`,
    [mode],
  );

  const onSave = useCallback(
    async (changes: GridChange[]) => {
      if (!matiereId) return;
      const aEnregistrer: Enregistrement[] = [];
      for (const change of changes) {
        const ligne = parId.get(change.rowId);
        if (!ligne) continue;
        const plan = planifierNoteTd(ligne, change.values, mode);
        if (plan.type === 'enregistrer') aEnregistrer.push({ ligne, plan });
      }
      // Rows before validation: one request for all of them (one transaction on the server). Corrections after
      // validation (examinations officer): one request per row, one after the other.
      const enregistrer = async (lot: Enregistrement[], motif?: string) => {
        const apresValidation = lot.filter((e) => e.ligne.validee && motif);
        const lignes = lot
          .filter((e) => !(e.ligne.validee && motif))
          .map(({ ligne, plan }) => ({
            inscriptionId: ligne.inscriptionId,
            ...plan.body,
            ...(motif ? { motif } : {}),
          }));
        if (lignes.length > 0) await enregistrerNotesTd(matiereId, lignes);
        for (const { ligne, plan } of apresValidation)
          await corrigerNoteTd(matiereId, ligne.inscriptionId, { ...plan.body, motif: motif! });
      };
      try {
        await enregistrer(aEnregistrer.filter((e) => !e.plan.correction));
        const corrections = aEnregistrer.filter((e) => e.plan.correction);
        if (corrections.length > 0) {
          await demander(
            corrections.map(({ ligne, plan }) => ({
              cle: ligne.inscriptionId,
              libelle: ligne.matricule,
              avant: decrire(ligne.presenceParticipation, ligne.controleContinu),
              apres: decrire(
                plan.body.presenceParticipation === undefined
                  ? ligne.presenceParticipation
                  : plan.body.presenceParticipation,
                plan.body.controleContinu === undefined ? ligne.controleContinu : plan.body.controleContinu,
              ),
            })),
            async (motif) => {
              await enregistrer(corrections, motif);
            },
          );
          setGeneration((g) => g + 1);
        }
        setErreur(null);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'VERSION_PERIMEE') setPerimee(true);
        else setErreur(e);
        throw e;
      } finally {
        await recharger();
      }
    },
    [matiereId, parId, mode, demander, decrire, recharger],
  );

  return {
    onSave,
    demande,
    erreur,
    perimee,
    generation,
    recharger: async () => {
      setPerimee(false);
      await recharger();
      setGeneration((g) => g + 1);
    },
  };
}
