import type { EntreeCatalogue, Session } from '@fseg/contrats';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useEpreuvesEdition } from '../../api/editions';
import { useFormations, useMaquettes, useSessions } from '../../api/referentiel';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { localized } from '../../i18n/formats';
import { libelleFormation, useLibelleSession } from '../e13-suivi-session/useLibelleSession';

export type Option = { value: string; label: string };
/** Values of the parameters of the chosen document, by the name the catalogue declares (« annee », « session »…). */
export type ValeursEdition = Record<string, string>;
export type TypeParametre = EntreeCatalogue['parametres'][number]['type'];

/** « No speciality » code of the lists (contract: « - » = without speciality). */
export const SANS_SPECIALITE = '-';

const uniques = <T>(items: T[], cle: (i: T) => string) => [...new Map(items.map((i) => [cle(i), i])).values()];

/** Session chosen among the parameters, or the auxiliary session of the épreuves (`/sessions/{session}/epreuves`). */
export function sessionDesEpreuves(
  document: EntreeCatalogue,
  valeurs: ValeursEdition,
  sessionAuxiliaire: string | null,
) {
  const parametre = document.parametres.find((p) => p.type === 'session');
  return parametre ? (valeurs[parametre.nom] ?? null) : sessionAuxiliaire;
}

/**
 * Options of the parameters of the chosen document, read from the academic settings of the chosen year: years,
 * sessions (F-27 L), levels, specialities and formations (F-02 L), UEs and matières of the curricula (F-03 L, of the
 * session's semester), épreuves of a session (F-28 L). Only what the document declares is loaded.
 */
export function useOptionsEdition(
  document: EntreeCatalogue | undefined,
  valeurs: ValeursEdition,
  sessionAuxiliaire: string | null,
) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const libelle = useLibelleSession();
  const { annees, annee } = useAnnee();
  const types = new Set(document?.parametres.map((p) => p.type));
  const anneeParametre = document?.parametres.find((p) => p.type === 'annee');
  const anneeId = (anneeParametre && valeurs[anneeParametre.nom]) || annee?.id;
  const avecEpreuves = types.has('epreuve');

  const { data: sessions = [] } = useSessions(anneeId, (types.has('session') || avecEpreuves) && can('F-27'));
  const avecStructure =
    types.has('niveau') || types.has('specialite') || types.has('formation') || types.has('ue') || types.has('matiere');
  const { data: formations = [] } = useFormations(anneeId, avecStructure && can('F-02'));
  const maquettes = useMaquettes(
    formations.map((f) => f.id),
    (types.has('ue') || types.has('matiere')) && can('F-03'),
  );
  const sessionEpreuves = document ? sessionDesEpreuves(document, valeurs, sessionAuxiliaire) : null;
  const { data: epreuves = [] } = useEpreuvesEdition(sessionEpreuves, avecEpreuves && can('F-28'));

  const session: Session | undefined = sessions.find((s) => s.id === sessionEpreuves);
  const valeurDe = (type: TypeParametre) => {
    const p = document?.parametres.find((x) => x.type === type);
    return p ? valeurs[p.nom] : undefined;
  };
  const niveau = valeurDe('niveau');
  const ueChoisie = valeurDe('ue');
  const semestre = session?.semestre ?? (valeurDe('semestre') ? Number(valeurDe('semestre')) : null);

  const options = useMemo(() => {
    const ues = maquettes.flatMap((m) => m.data?.ues ?? []).filter((u) => semestre === null || u.semestre === semestre);
    const matieres = (ueChoisie ? ues.filter((u) => u.id === ueChoisie) : ues).flatMap((u) => u.matieres);
    const parType: Partial<Record<TypeParametre, Option[]>> = {
      annee: (annees.length > 0 ? annees : annee ? [annee] : []).map((a) => ({ value: a.id, label: a.libelle })),
      session: sessions.map((s) => ({ value: s.id, label: libelle.court(s) })),
      semestre: [1, 2].map((n) => ({ value: String(n), label: t('e17.parametres.semestreLibelle', { semestre: n }) })),
      niveau: uniques(
        formations.map((f) => f.niveau),
        (n) => n.code,
      )
        .sort((a, b) => a.ordre - b.ordre)
        .map((n) => ({ value: n.code, label: localized(n.libelle, n.libelleEn) })),
      specialite: [
        { value: SANS_SPECIALITE, label: t('e17.parametres.sansSpecialite') },
        ...uniques(
          formations
            .filter((f) => !niveau || f.niveau.code === niveau)
            .flatMap((f) => (f.specialite ? [f.specialite] : [])),
          (s) => s.code,
        ).map((s) => ({ value: s.code, label: `${s.code} – ${localized(s.libelle, s.libelleEn)}` })),
      ],
      formation: formations.map((f) => ({ value: f.id, label: libelleFormation(f) })),
      ue: uniques(ues, (u) => u.id).map((u) => ({
        value: u.id,
        label: `${u.code} – ${localized(u.intitule, u.intituleEn)}`,
      })),
      matiere: uniques(matieres, (m) => m.id).map((m) => ({
        value: m.id,
        label: `${m.code} – ${localized(m.intitule, m.intituleEn)}`,
      })),
      epreuve: epreuves.map((e) => ({
        value: e.id,
        label: `${e.codeMatiere} – ${localized(e.intitule, e.intituleEn)}`,
      })),
    };
    return parType;
  }, [annees, annee, sessions, formations, maquettes, epreuves, semestre, ueChoisie, niveau, libelle, t]);

  return { options, sessions, session, anneeId };
}
