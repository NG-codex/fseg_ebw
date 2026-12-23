import type { SituationFinanciere } from '@fseg/contrats';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatAmount, formatDate } from '../../i18n/formats';
import classes from './PageInscriptions.module.css';
import { TuileAutorisation } from './TuileAutorisation';

/**
 * "Situation" box (mockup V20, right): university fees paid, permission to sit each semester (RG-08, RG-09, with
 * "by moratorium"), medical fees of the year (RG-52), moratorium and withheld results awaiting payment (RG-30).
 */
export function CarteSituation({ situation }: { situation: SituationFinanciere }) {
  const { t } = useTranslation();
  const titleId = useId();
  const moratoire =
    situation.moratoires.find((m) => m.statut === 'ACTIF') ??
    situation.moratoires.find((m) => m.statut === 'EN_ATTENTE');
  const retenues = situation.retenues;

  return (
    <section aria-labelledby={titleId} className={`${classes.card} ${classes.situation}`}>
      <div className={classes.situationHead}>
        <h2 id={titleId} className={`fseg-titre ${classes.headline}`}>
          {t('e07.situation.titre', { annee: situation.annee })}
        </h2>
        <span className={classes.muted}>
          {t('e07.situation.droitsAnnuels', { montant: formatAmount(situation.droits.total) })}
        </span>
      </div>

      <div className={classes.tiles}>
        <div className={classes.tile}>
          <span className={classes.tileLabel}>{t('e07.situation.totalPaye')}</span>
          <span className={`fseg-titre ${classes.tileValue}`}>{formatAmount(situation.droits.paye)}</span>
        </div>
        <TuileAutorisation semestre={1} autorisation={situation.autorisations.semestre1} />
        <TuileAutorisation semestre={2} autorisation={situation.autorisations.semestre2} />
      </div>

      <div className={classes.boxes}>
        <div className={classes.box}>
          <span className={classes.boxLabel}>{t('e07.situation.fraisMedicaux')}</span>
          <span
            className={`${classes.boxValue} ${situation.fraisAnnee.statut === 'NON_PAYES' ? classes.boxDanger : ''}`}
          >
            {t(`e07.situation.frais.${situation.fraisAnnee.statut}`, {
              numero: situation.fraisAnnee.recu?.numeroRecu ?? '',
            })}
          </span>
        </div>
        <div className={classes.box}>
          <span className={classes.boxLabel}>{t('e07.situation.moratoire')}</span>
          <span className={classes.boxValue}>
            {!moratoire
              ? t('e07.situation.aucun')
              : moratoire.statut === 'ACTIF'
                ? t('e07.situation.moratoireValeur', {
                    reference: moratoire.reference ?? moratoire.referenceDecision ?? '',
                    date: formatDate(moratoire.echeance),
                  })
                : t('e07.situation.moratoireNonValide', {
                    reference: moratoire.reference ?? moratoire.referenceDecision ?? '',
                  })}
          </span>
        </div>
        <div className={classes.box}>
          <span className={classes.boxLabel}>{t('e07.situation.retenues')}</span>
          <span className={classes.boxValue}>
            {retenues.length === 0
              ? t('e07.situation.aucun')
              : t('e07.situation.retenuesNombre', { count: retenues.length })}
          </span>
        </div>
      </div>
    </section>
  );
}
