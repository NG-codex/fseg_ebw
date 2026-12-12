import { useTranslation } from 'react-i18next';
import { useEntetePublic } from '../../api/etablissement';

/** Public header of the institution in the chosen language (texts read from the version in force, É-01). */
export function useEnTeteLocalise() {
  const { i18n } = useTranslation();
  const { data: entete } = useEntetePublic();
  const en = i18n.language === 'en';
  if (!entete) return null;
  const pick = (fr: string, english: string) => (en && english ? english : fr);
  const lignes = en && entete.lignesEnteteEn.length > 0 ? entete.lignesEnteteEn : entete.lignesEnteteFr;
  return {
    universite: pick(entete.nomUniversiteFr, entete.nomUniversiteEn),
    faculte: pick(entete.nomFaculteFr, entete.nomFaculteEn),
    sigleFaculte: entete.sigleFaculte,
    lignes,
    logoUrl: entete.logos.centre ?? entete.logos.gauche ?? entete.logos.droit,
  };
}

/**
 * Names shown on the sign-in screen: those of the institution version in force, otherwise the application's own
 * texts (screen preview, or server not reachable yet).
 */
export function useNomsEtablissement() {
  const { t } = useTranslation();
  const entete = useEnTeteLocalise();
  return {
    universite: entete?.universite ?? t('gabarit.universite'),
    faculte: entete?.faculte ?? t('e01.faculte'),
    sigle: entete?.sigleFaculte ?? t('gabarit.faculte'),
  };
}
