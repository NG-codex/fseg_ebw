import type { Programme } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { syntheseProgramme } from './programme';

/** "Matricule 24EM0112B · Inscrit en L2 SEG · redoublant · 1 dette de L1" (V26). */
export function useSousTitre(programme: Programme | undefined, matricule: string | undefined): string {
  const { t } = useTranslation();
  if (!programme) return '';
  const s = syntheseProgramme(programme);
  const morceaux = [
    t('e22.etudiant.matricule', { matricule: matricule ?? '' }),
    t('e22.etudiant.inscritFormation', { formation: programme.formation }),
  ];
  if (programme.statutInscription === 'REDOUBLANT')
    morceaux.push(
      programme.redoublements.nombre > 1
        ? t('e22.etudiant.redoublantN', { niveau: programme.niveau, n: programme.redoublements.nombre })
        : t('e22.etudiant.redoublant', { niveau: programme.niveau }),
    );
  if (programme.statutInscription === 'PASSAGE_CONDITIONNEL') morceaux.push(t('e22.etudiant.passage'));
  if (s.dettes > 0 && s.niveauDettes)
    morceaux.push(t('e22.etudiant.dettes', { count: s.dettes, niveau: s.niveauDettes }));
  return morceaux.join(' · ');
}
