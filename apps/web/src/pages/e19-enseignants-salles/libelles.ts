import type { Formation } from '@fseg/contrats';
import i18n from '../../i18n';
import { localized } from '../../i18n/formats';

/** "Licence 3 AED": level label and speciality (otherwise filière) code, as in the mockups V10 and V43. */
export function formationLongue(f: Pick<Formation, 'niveau' | 'filiere' | 'specialite'>): string {
  return `${localized(f.niveau.libelle, f.niveau.libelleEn)} ${f.specialite?.code ?? f.filiere.code}`;
}

/** "NGONO Paul" */
export function nomComplet(e: { nom: string; prenoms: string }): string {
  return [e.nom, e.prenoms].filter(Boolean).join(' ');
}

/** Hours from a decimal string ("96" → "96 h"), language separator, no floating-point computation. */
export function heures(volume: string | null | undefined, unite: string): string {
  if (!volume) return '—';
  const [entier = '0', decimales = ''] = volume.split('.');
  const fraction = decimales.replace(/0+$/, '');
  return `${entier}${fraction ? (i18n.language === 'en' ? '.' : ',') + fraction : ''} ${unite}`;
}
