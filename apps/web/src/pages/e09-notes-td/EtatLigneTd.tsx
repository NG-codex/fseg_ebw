import type { LigneNoteTd } from '@fseg/contrats';
import { Tooltip } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { HistoriqueLigneTd } from './HistoriqueLigneTd';
import classes from './PageNotesTd.module.css';
import { etatLigneTd } from './planNotesTd';

type Props = { matiereId: string; ligne: LigneNoteTd; ccSeul: boolean };

const TONS = { enCours: 'info', sansNote: 'warning', enregistree: 'success', validee: 'success' } as const;

/**
 * "État de la ligne" of the TD grid (mockup V27): being entered, no mark, saved or validated; a corrected row shows
 * its version, whose history (versions, authors, motifs) is loaded on hover (criterion 3).
 */
export function EtatLigneTd({ matiereId, ligne, ccSeul }: Props) {
  const { t } = useTranslation();
  const etat = etatLigneTd(ligne);
  return (
    <span className={classes.etat}>
      <StatusBadge tone={TONS[etat]}>{t(`e09.etats.${etat}`)}</StatusBadge>
      {ligne.version > 1 && (
        <Tooltip
          multiline
          maw={420}
          withArrow
          label={<HistoriqueLigneTd matiereId={matiereId} inscriptionId={ligne.inscriptionId} ccSeul={ccSeul} />}
        >
          <button
            type="button"
            className={classes.version}
            aria-label={t('e09.historique.aria', { matricule: ligne.matricule })}
          >
            {t('e09.historique.version', { n: ligne.version })}
          </button>
        </Tooltip>
      )}
    </span>
  );
}
