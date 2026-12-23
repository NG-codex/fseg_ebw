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
import { referenceMoratoire, useLibellePiece, useLibelleSessionMoratoire } from './libelles';
import { PiecesJointes } from './PiecesJointes';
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
  const libelleSession = useLibelleSessionMoratoire();
  const libellePiece = useLibellePiece();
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
      title={t('e25.moratoires.detail.titre', { reference: referenceMoratoire(m) })}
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
      {m.reference && (
        <div className={classes.referenceDossier}>
          <span>{t('e25.moratoires.detail.aRecopier')}</span>
          <strong className="fseg-code">{m.reference}</strong>
        </div>
      )}
      <dl className={classes.details}>
        <div className={classes.wide}>
          <dt>{t('e25.nouveau.etudiant')}</dt>
          <dd>
            {libelleEtudiant(m)} · {m.formation}
          </dd>
        </div>
        <div>
          <dt>{t('e25.moratoires.colonnes.statut')}</dt>
          <dd>
            <StatusBadge tone={TON_MORATOIRE[m.statut]}>{statut}</StatusBadge>
          </dd>
        </div>
        <div>
          <dt>{t('e25.nouveau.session')}</dt>
          <dd>
            {m.session
              ? libelleSession(m.session)
              : m.semestres.map((s) => t('e25.semestreCourt', { semestre: s })).join(', ')}
          </dd>
        </div>
        <div>
          <dt>{t('e25.moratoires.detail.demandeLe')}</dt>
          <dd>{formatDate(m.saisiLe)}</dd>
        </div>
        <div>
          <dt>{t('e25.nouveau.echeance')}</dt>
          <dd>{formatDate(m.echeance)}</dd>
        </div>
        <div>
          <dt>{t('e25.nouveau.montant')}</dt>
          <dd>
            {m.montantAAtteindre !== null
              ? formatAmount(m.montantAAtteindre)
              : m.montantDiffere !== null
                ? formatAmount(m.montantDiffere)
                : '—'}
          </dd>
        </div>
        <div>
          <dt>{t('e25.moratoires.colonnes.validePar')}</dt>
          <dd>
            {m.valideLe
              ? t('e25.moratoires.detail.valideLe', { nom: m.validePar ?? '', date: formatDate(m.valideLe) })
              : t('e25.moratoires.nonValide')}
          </dd>
        </div>
        {m.referenceDecision && (
          <div>
            <dt>{t('e25.moratoires.detail.decisionAncienne')}</dt>
            <dd>
              {m.referenceDecision}
              {m.dateDecision && ` · ${formatDate(m.dateDecision)}`}
            </dd>
          </div>
        )}
        <div className={classes.wide}>
          <dt>{t('e25.nouveau.pieces')}</dt>
          <dd>
            {m.pieces.length === 0 ? (
              '—'
            ) : (
              <ul className={classes.pieces}>
                {m.pieces.map((p) => (
                  <li key={p.id}>{libellePiece(p)}</li>
                ))}
              </ul>
            )}
          </dd>
        </div>
        <PiecesJointes moratoire={m} />
        {m.motif && (
          <div className={classes.wide}>
            <dt>{t('e25.nouveau.motif')}</dt>
            <dd>{m.motif}</dd>
          </div>
        )}
        {m.motifValidation && (
          <div className={classes.wide}>
            <dt>{t('e25.moratoires.detail.motifValidation')}</dt>
            <dd>{m.motifValidation}</dd>
          </div>
        )}
        {m.motifStatut && (
          <div className={classes.wide}>
            <dt>{t('e25.moratoires.detail.motifStatut')}</dt>
            <dd>{m.motifStatut}</dd>
          </div>
        )}
      </dl>
    </FenetreDetail>
  );
}
