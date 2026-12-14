import type { Moratoire } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { FenetreDetail } from '../../components/FenetreDetail';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { formatAmount, formatDate } from '../../i18n/formats';
import { libelleEtudiant } from '../e07-inscriptions/libelles';
import classes from './E25.module.css';
import { TON_MORATOIRE } from './statuts';

type Props = {
  moratoire: Moratoire;
  onClose: () => void;
  onValider: (m: Moratoire) => void;
  onRefuser: (m: Moratoire) => void;
  onAnnuler: (m: Moratoire) => void;
};

/**
 * Moratorium detail (rule 9, size md). Validating (F-61 V) gives it effect on the permission to sit (RG-08, RG-09);
 * cancelling requires a motif. Both are shown disabled with their reason when the status no longer allows them.
 */
export function DetailMoratoire({ moratoire: m, onClose, onValider, onRefuser, onAnnuler }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const statut = t(`e25.moratoires.statuts.${m.statut}`);
  // Awaiting validation: validate or refuse; validated and active: cancel (RG-29).
  const raisonValider =
    m.statut === 'EN_ATTENTE'
      ? null
      : m.statut === 'ACTIF'
        ? t('e25.moratoires.raisons.dejaValide')
        : t('e25.moratoires.raisons.statut', { statut });
  const raisonAnnuler = m.statut !== 'ACTIF' ? t('e25.moratoires.raisons.statut', { statut }) : null;

  return (
    <FenetreDetail
      opened
      onClose={onClose}
      size="md"
      title={t('e25.moratoires.detail.titre', { reference: m.referenceDecision })}
      actions={
        <>
          <Button variant="default" onClick={onClose}>
            {t('commun.actions.fermer')}
          </Button>
          {can('F-61', 'V') && (
            <>
              {m.statut === 'EN_ATTENTE' ? (
                <ActionDesactivee color="brick" variant="outline" reason={null} onClick={() => onRefuser(m)}>
                  {t('e25.moratoires.refuser')}
                </ActionDesactivee>
              ) : (
                <ActionDesactivee color="brick" variant="outline" reason={raisonAnnuler} onClick={() => onAnnuler(m)}>
                  {t('e25.moratoires.annuler')}
                </ActionDesactivee>
              )}
              <ActionDesactivee reason={raisonValider} onClick={() => onValider(m)}>
                {t('commun.actions.valider')}
              </ActionDesactivee>
            </>
          )}
        </>
      }
    >
      <dl className={classes.details}>
        <div className={classes.wide}>
          <dt>{t('e25.nouveau.etudiant')}</dt>
          <dd>
            {libelleEtudiant(m)} · {m.formation}
          </dd>
        </div>
        <div>
          <dt>{t('e25.nouveau.reference')}</dt>
          <dd>{m.referenceDecision}</dd>
        </div>
        <div>
          <dt>{t('e25.moratoires.colonnes.statut')}</dt>
          <dd>
            <StatusBadge tone={TON_MORATOIRE[m.statut]}>{statut}</StatusBadge>
          </dd>
        </div>
        <div>
          <dt>{t('e25.nouveau.date')}</dt>
          <dd>{formatDate(m.dateDecision)}</dd>
        </div>
        <div>
          <dt>{t('e25.nouveau.echeance')}</dt>
          <dd>{formatDate(m.echeance)}</dd>
        </div>
        <div>
          <dt>{t('e25.nouveau.semestres')}</dt>
          <dd>{m.semestres.map((s) => t('e25.semestreCourt', { semestre: s })).join(', ')}</dd>
        </div>
        <div>
          <dt>{t('e25.nouveau.montant')}</dt>
          <dd>{m.montantDiffere === null ? '—' : formatAmount(m.montantDiffere)}</dd>
        </div>
        <div>
          <dt>{t('e25.moratoires.colonnes.validePar')}</dt>
          <dd>
            {m.valideLe
              ? t('e25.moratoires.detail.valideLe', { nom: m.validePar ?? '', date: formatDate(m.valideLe) })
              : t('e25.moratoires.nonValide')}
          </dd>
        </div>
        {m.motif && (
          <div className={classes.wide}>
            <dt>{t('e25.nouveau.motif')}</dt>
            <dd>{m.motif}</dd>
          </div>
        )}
      </dl>
    </FenetreDetail>
  );
}
