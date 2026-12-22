import type { DemandeCorrection, StatutDemandeCorrection } from '@fseg/contrats';
import type { TFunction } from 'i18next';
import { ApiError } from '../../api/client';
import type { Tone } from '../../components/StatusBadge';
import { formatNote } from '../../i18n/formats';

export const STATUTS: StatutDemandeCorrection[] = ['EN_ATTENTE', 'APPLIQUEE', 'TRAITEE', 'REFUSEE', 'ANNULEE'];
export const OBJETS = ['EN_TETE', 'NOTE_EXAMEN', 'NOTE_TD', 'MAQUETTE', 'ETABLISSEMENT'] as const;

export const TONS_STATUT: Record<StatutDemandeCorrection, Tone> = {
  EN_ATTENTE: 'warning',
  APPLIQUEE: 'success',
  TRAITEE: 'success',
  REFUSEE: 'danger',
  ANNULEE: 'neutral',
};

export const estStatut = (v: string | null): v is StatutDemandeCorrection => !!v && (STATUTS as string[]).includes(v);
export const estObjet = (v: string | null): v is (typeof OBJETS)[number] =>
  !!v && (OBJETS as readonly string[]).includes(v);

/** Keys of the values that hold a mark on 20 (shown "12,50" or "12.50" by language). */
const NOTES = new Set(['note', 'presenceParticipation', 'controleContinu', 'total']);

/**
 * Readable values of a request (server strings: EN_TETE { numeroAnonymat, matricule }, NOTE_EXAMEN { note, presence },
 * NOTE_TD { presenceParticipation, controleContinu, total }, MAQUETTE and ETABLISSEMENT { texte }): "Note : 12,50",
 * "Absent", the free text as it is. Empty values are left out; nothing at all gives the empty-cell mark.
 */
export function texteValeurs(valeurs: Record<string, string | null> | null, t: TFunction): string {
  if (!valeurs) return '—';
  const morceaux = Object.entries(valeurs).flatMap(([cle, valeur]) => {
    if (valeur === null || valeur === '') return [];
    if (cle === 'texte') return [valeur];
    if (cle === 'presence') return valeur === 'ABSENT' ? [t('e30.valeurs.absent')] : [];
    const affichee = NOTES.has(cle) ? formatNote(valeur) : valeur;
    return [`${t(`e30.valeurs.${cle}`, { defaultValue: cle })} : ${affichee}`];
  });
  return morceaux.length > 0 ? morceaux.join(' · ') : '—';
}

/** What the request is about: "POE1401 · n° 0589", "POE1401" (TD) or the free text of a maquette request. */
export function texteCible(d: DemandeCorrection, t: TFunction): string {
  if (d.cible) return d.cible;
  const morceaux = [
    d.codeMatiere,
    d.numeroAnonymat ? t('e30.liste.numero', { numero: d.numeroAnonymat }) : null,
  ].filter((x): x is string => !!x);
  return morceaux.length > 0 ? morceaux.join(' · ') : '—';
}

/** Refusal because the final PV of the session is issued (409, `params.pvDefinitif`): the students' requests take over. */
export const estPvDefinitif = (e: unknown) => e instanceof ApiError && e.params?.pvDefinitif === true;
