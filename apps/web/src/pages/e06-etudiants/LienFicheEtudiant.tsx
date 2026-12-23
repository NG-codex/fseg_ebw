import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useUrlModal } from '../../components/useUrlModal';
import { useDroits } from '../../droits/useDroits';
import classes from './e06.module.css';
import { PARAM_FICHE } from './useFicheParMatricule';

/**
 * Student name or matricule that opens the student record (`?fiche=<matricule>`, DA-55) without leaving the screen;
 * plain text without F-09. The click does not reach the row (which may open its own detail).
 */
export function LienFicheEtudiant({ matricule, children }: { matricule: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const fiche = useUrlModal(PARAM_FICHE);
  if (!can('F-09')) return <>{children}</>;
  return (
    <button
      type="button"
      className={classes.lienFiche}
      title={t('e06.fiche.ouvrir')}
      onClick={(e) => {
        e.stopPropagation();
        fiche.open(matricule);
      }}
    >
      {children}
    </button>
  );
}
