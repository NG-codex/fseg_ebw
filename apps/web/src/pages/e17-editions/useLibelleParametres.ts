import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useSessions } from '../../api/referentiel';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { formatDate } from '../../i18n/formats';
import { useLibelleSession } from '../e13-suivi-session/useLibelleSession';
import { SANS_SPECIALITE } from './useOptionsEdition';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Readable summary of the parameters of an edition (« 2026-2027 · Session normale – S1 · L1 »): the server stores
 * identifiers; the year and the sessions of the year already read are named, the codes, semesters and dates shown
 * as they are, the other identifiers left out.
 */
export function useLibelleParametres() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annees, annee } = useAnnee();
  const libelle = useLibelleSession();
  const { data: sessions } = useSessions(annee?.id, can('F-27'));
  // Stable while its data stay the same: the list columns are built from it (cells are not remounted).
  return useCallback(
    (parametres: Record<string, unknown>): string => {
      const morceaux = Object.entries(parametres).flatMap(([nom, valeur]) => {
        if (typeof valeur !== 'string' && typeof valeur !== 'number') return [];
        const texte = String(valeur);
        if (nom === 'annee') return annees.filter((a) => a.id === texte).map((a) => a.libelle);
        if (nom === 'session') return (sessions ?? []).filter((s) => s.id === texte).map((s) => libelle.court(s));
        if (nom === 'semestre') return [t('e17.parametres.semestreLibelle', { semestre: texte })];
        if (nom === 'specialite' && texte === SANS_SPECIALITE) return [t('e17.parametres.sansSpecialite')];
        if (DATE.test(texte)) return [formatDate(texte)];
        return UUID.test(texte) ? [] : [texte];
      });
      return morceaux.length > 0 ? morceaux.join(' · ') : '—';
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `libelle` follows `t`
    [t, annees, sessions],
  );
}
