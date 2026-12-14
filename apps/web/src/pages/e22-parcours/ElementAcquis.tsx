import type { Acquis } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { formatNote } from '../../i18n/formats';
import classes from './e22.module.css';
import { formatCredits } from './programme';

type Props = {
  acquis: Acquis;
  avecLibelle?: boolean;
  onValider: (a: Acquis) => void;
  onAnnuler: (a: Acquis) => void;
  enCours: boolean;
};

/**
 * One acquired element (V26): mark, credits, origin (computed or historical with its minutes); a historical
 * element awaits the exams officer's validation (RG-26); a cancelled one stays, struck through, with its motif.
 */
export function ElementAcquis({ acquis, avecLibelle = true, onValider, onAnnuler, enCours }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const peutValider = can('F-59', 'V') && !acquis.annule;
  return (
    <div className={classes.matiere}>
      {avecLibelle && (
        <span className={acquis.annule ? classes.annule : undefined}>
          {acquis.intitule ? `${acquis.code} – ${acquis.intitule}` : acquis.code}
        </span>
      )}
      <span className={classes.matiereLigne}>
        <span className={`${classes.note} ${acquis.annule ? classes.annule : ''}`}>
          {formatNote(acquis.noteFinale)}
        </span>
        {acquis.creditsAcquis !== null && (
          <span className={acquis.annule ? classes.annule : undefined}>
            {t('e22.acquis.credits', { n: formatCredits(acquis.creditsAcquis) })}
          </span>
        )}
        <StatusBadge tone={acquis.origine === 'CALCUL' ? 'success' : 'neutral'}>
          {t(`e22.acquis.origines.${acquis.origine}`)}
        </StatusBadge>
        {acquis.referencePv && <span className={classes.codes}>{acquis.referencePv}</span>}
        {acquis.annule && <StatusBadge tone="danger">{t('e22.acquis.annule')}</StatusBadge>}
        {!acquis.valide && !acquis.annule && <StatusBadge tone="warning">{t('e22.acquis.enAttente')}</StatusBadge>}
      </span>
      {acquis.annule && acquis.motifAnnulation && (
        <span className={classes.motifAnnulation}>{acquis.motifAnnulation}</span>
      )}
      {peutValider && (
        <span className={classes.matiereLigne}>
          {!acquis.valide && (
            <Button size="compact-xs" variant="light" loading={enCours} onClick={() => onValider(acquis)}>
              {t('e22.acquis.valider')}
            </Button>
          )}
          {acquis.origine === 'HISTORIQUE' && (
            <Button size="compact-xs" variant="subtle" color="brick" onClick={() => onAnnuler(acquis)}>
              {t('e22.acquis.annuler')}
            </Button>
          )}
        </span>
      )}
    </div>
  );
}
