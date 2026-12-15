import type { SituationFinanciere } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { formatAmount } from '../../i18n/formats';
import classes from './PageInscriptions.module.css';

type Autorisation = SituationFinanciere['autorisations']['semestre1'];

/** Tile "Autorisé à composer (Sx)": yes, yes by moratorium, or no with what is missing (RG-08, RG-09). */
export function TuileAutorisation({ semestre, autorisation }: { semestre: number; autorisation: Autorisation }) {
  const { t } = useTranslation();
  const { autorise, parMoratoire, resteAPayer, motifs } = autorisation;
  let valeur: string;
  if (autorise) valeur = parMoratoire ? t('e07.situation.ouiMoratoire') : t('e07.situation.oui');
  else if (resteAPayer > 0) valeur = t('e07.situation.nonReste', { montant: formatAmount(resteAPayer) });
  else valeur = t(`e07.situation.nonMotif.${motifs.find((m) => m !== 'DROITS') ?? 'DROITS'}`);
  return (
    <div className={`${classes.tile} ${autorise ? classes.tileSuccess : classes.tileWarning}`}>
      <span className={classes.tileLabel}>{t('e07.situation.autorise', { semestre })}</span>
      <span className={autorise ? `fseg-titre ${classes.tileValue}` : classes.tileValueSmall}>{valeur}</span>
    </div>
  );
}
