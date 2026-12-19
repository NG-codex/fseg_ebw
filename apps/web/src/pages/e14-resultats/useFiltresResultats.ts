import type { ResultatsMatiere, ResultatsUe } from '@fseg/contrats';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFormations, useSessions } from '../../api/referentiel';
import { useResultatsMatiere, useResultatsUe } from '../../api/sessions';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { libelleFormation } from '../e13-suivi-session/useLibelleSession';

export type Vue = 'matiere' | 'ue' | 'semestre';

/** Option of a filter: identifier and label as served (already in the user's language). */
export type Option = { id: string; libelle: string; credits?: string };

type MatiereResultat = ResultatsMatiere['matieres'][number];

const uniques = <T extends { id: string }>(items: T[]) => [...new Map(items.map((i) => [i.id, i])).values()];

/**
 * Filters of É-14 kept in the address (`?formation=&ue=&matiere=&vue=`). The options come from the results served
 * for the session, already restricted to the account's scope by the server (criterion 3: a teacher only sees his
 * matières): by matière, `GET /sessions/{id}/resultats` (F-29); by UE and semester, `GET /sessions/{id}/resultats/ue`
 * (F-30). The formations are listed with F-02, otherwise taken from the results.
 */
export function useFiltresResultats(sessionId: string | undefined) {
  const { can } = useDroits();
  const { annee } = useAnnee();
  const [params, setParams] = useSearchParams();
  const { data: sessions = [] } = useSessions(annee?.id, can('F-76'));
  const session = sessions.find((s) => s.id === sessionId);

  const vues: Vue[] = can('F-30') ? ['matiere', 'ue', 'semestre'] : ['matiere'];
  const demandee = params.get('vue') as Vue | null;
  const vue: Vue =
    demandee && vues.includes(demandee) ? demandee : params.get('matiere') || !can('F-30') ? 'matiere' : 'ue';

  // Formations: the year's list (F-02), otherwise those of the matières served.
  const listeFormations = can('F-02');
  const { data: toutesFormations = [] } = useFormations(annee?.id, listeFormations && !!sessionId);
  const formationsListe = useMemo<Option[] | null>(
    () => (listeFormations ? toutesFormations.map((f) => ({ id: f.id, libelle: libelleFormation(f) })) : null),
    [listeFormations, toutesFormations],
  );
  const formationListe = formationsListe?.find((f) => f.id === params.get('formation')) ?? formationsListe?.[0];

  const parMatiere = useResultatsMatiere(
    sessionId,
    { formation: formationListe?.id },
    (vue === 'matiere' || !listeFormations) && (!listeFormations || !!formationListe),
  );
  const matieresServies = useMemo(() => parMatiere.data?.matieres ?? [], [parMatiere.data]);
  const formations = useMemo<Option[]>(
    () =>
      formationsListe ?? uniques(matieresServies.map((m) => ({ id: m.formation.id, libelle: m.formation.intitule }))),
    [formationsListe, matieresServies],
  );
  const formation = formations.find((f) => f.id === params.get('formation')) ?? formations[0];

  const parUe = useResultatsUe(sessionId, { formation: formation?.id }, vue !== 'matiere');

  // UEs and matières of the chosen formation, from the results of the current view.
  const matieresFormation = useMemo<MatiereResultat[]>(
    () => matieresServies.filter((m) => m.formation.id === formation?.id),
    [matieresServies, formation?.id],
  );
  const uesServies: ResultatsUe['ues'] = useMemo(() => parUe.data?.ues ?? [], [parUe.data]);
  const ues = useMemo<Option[]>(
    () =>
      vue === 'matiere'
        ? uniques(matieresFormation.map((m) => ({ id: m.ue.id, libelle: `${m.ue.code} – ${m.ue.intitule}` })))
        : uesServies.map((u) => ({ id: u.id, libelle: `${u.code} – ${u.intitule}`, credits: u.credits })),
    [vue, matieresFormation, uesServies],
  );
  const ueOption = ues.find((u) => u.id === params.get('ue')) ?? ues[0];
  const ue = uesServies.find((u) => u.id === ueOption?.id);
  const matieresUe = useMemo(
    () => matieresFormation.filter((m) => m.ue.id === ueOption?.id),
    [matieresFormation, ueOption?.id],
  );
  const matieres = useMemo<Option[]>(
    () =>
      vue === 'matiere'
        ? matieresUe.map((m) => ({ id: m.id, libelle: `${m.code} – ${m.intitule}` }))
        : (ue?.matieres ?? []).map((m) => ({ id: m.id, libelle: `${m.code} – ${m.intitule}` })),
    [vue, matieresUe, ue],
  );
  const matiere =
    vue === 'matiere' ? (matieresUe.find((m) => m.id === params.get('matiere')) ?? matieresUe[0]) : undefined;

  const changer = (valeurs: Partial<Record<'formation' | 'ue' | 'matiere' | 'vue', string | null>>) =>
    setParams(
      (courant) => {
        const suivant = new URLSearchParams(courant);
        for (const [cle, valeur] of Object.entries(valeurs)) {
          if (valeur) suivant.set(cle, valeur);
          else suivant.delete(cle);
        }
        return suivant;
      },
      { replace: true },
    );

  return {
    annee,
    sessions,
    session,
    formations,
    formation,
    ues,
    ueOption,
    ue,
    matieres,
    matiere,
    vues,
    vue,
    parMatiere,
    parUe,
    choisirFormation: (id: string | null) => changer({ formation: id, ue: null, matiere: null }),
    choisirUe: (id: string | null) => changer({ ue: id, matiere: null }),
    /** A matière shows its results; « all the matières of the UE » shows the UE (F-30). */
    choisirMatiere: (id: string | null) => changer(id ? { matiere: id, vue: 'matiere' } : { matiere: null, vue: 'ue' }),
    choisirVue: (v: Vue) => changer({ vue: v, matiere: null }),
  };
}

export type FiltresResultats = ReturnType<typeof useFiltresResultats>;
