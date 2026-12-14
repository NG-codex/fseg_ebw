import type { Formation, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { localized } from '../../i18n/formats';

/** Labels of a session, shared by É-13 and É-14: « Session normale – S1 », « … – Semestre 1 – 2026-2027 ». */
export function useLibelleSession() {
  const { t } = useTranslation();
  const type = (s: Pick<Session, 'type'>) => t(`typesSession.${s.type}`);
  return {
    court: (s: Pick<Session, 'type' | 'semestre'>) => t('e13.libelle.court', { type: type(s), semestre: s.semestre }),
    long: (s: Pick<Session, 'type' | 'semestre' | 'annee'>) =>
      t('e13.libelle.long', { type: type(s), semestre: s.semestre, annee: s.annee }),
  };
}

/** « Licence 1 · SEG »: level in the chosen language and speciality (otherwise filière) code (mockup V31). */
export function libelleFormation(f: Pick<Formation, 'niveau' | 'specialite' | 'filiere'>) {
  return `${localized(f.niveau.libelle, f.niveau.libelleEn)} · ${f.specialite?.code ?? f.filiere.code}`;
}
