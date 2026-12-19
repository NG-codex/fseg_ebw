import type { Paiement } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useDemanderAnnulationPaiement,
  useRefuserAnnulationPaiement,
  useValiderAnnulationPaiement,
} from '../../api/inscriptions';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { formatAmount, formatDate, formatDateTime } from '../../i18n/formats';
import { etatPaiement, libelleTranche } from './libelles';
import classes from './PageInscriptions.module.css';

type Props = {
  paiement: Paiement;
  onClose: () => void;
  /** Opens the preview of the faculty's receipt for this payment; absent without the right (F-42 E, F-44 E). */
  onImprimer?: () => void;
};

/**
 * Receipt detail (rule 9, size md), with the printing of the faculty's receipt (F-42). No deletion: a cancellation
 * is requested with a motif (F-13 E), then validated or refused with a motif (F-13 V, by another person); until
 * validated the payment still counts (É-07, actions; invariant 1). A refused request can be made again.
 */
export function DetailRecu({ paiement, onClose, onImprimer }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const [confirmation, setConfirmation] = useState<'demande' | 'validation' | 'refus' | null>(null);
  const demande = useDemanderAnnulationPaiement();
  const validation = useValiderAnnulationPaiement();
  const refus = useRefuserAnnulationPaiement();
  const etat = etatPaiement(paiement);
  const numero = paiement.numeroRecu;

  const raisonDemande =
    etat === 'ANNULATION_DEMANDEE'
      ? t('e07.detailRecu.raisons.dejaDemandee')
      : etat === 'ANNULE'
        ? t('e07.detailRecu.raisons.dejaAnnule')
        : null;
  const raisonValidation =
    etat === 'ANNULE'
      ? t('e07.detailRecu.raisons.dejaAnnule')
      : etat === 'VALIDE'
        ? t('e07.detailRecu.raisons.aucuneDemande')
        : null;
  const fermerConfirmation = () => {
    setConfirmation(null);
    demande.reset();
    validation.reset();
    refus.reset();
  };
  const motifDemande = paiement.motifAnnulation && (
    <div>{t('e07.recus.motifAnnulation', { motif: paiement.motifAnnulation })}</div>
  );

  return (
    <>
      <FenetreDetail
        opened
        onClose={onClose}
        size="md"
        title={t('e07.detailRecu.titre', { numero })}
        actions={
          <>
            <Button variant="default" onClick={onClose}>
              {t('commun.actions.fermer')}
            </Button>
            {onImprimer && (
              <ActionDesactivee
                variant="default"
                leftSection={<Icon name="print" size={18} />}
                reason={etat === 'ANNULE' ? t('e07.detailRecu.raisons.dejaAnnule') : null}
                onClick={onImprimer}
              >
                {t('e07.documents.imprimerRecu')}
              </ActionDesactivee>
            )}
            {can('F-13', 'E') && (
              <ActionDesactivee
                color="brick"
                variant="outline"
                reason={raisonDemande}
                onClick={() => setConfirmation('demande')}
              >
                {t('e07.detailRecu.demanderAnnulation')}
              </ActionDesactivee>
            )}
            {can('F-13', 'V') && (
              <>
                <ActionDesactivee
                  variant="default"
                  reason={raisonValidation}
                  onClick={() => setConfirmation('refus')}
                >
                  {t('e07.detailRecu.refuserAnnulation')}
                </ActionDesactivee>
                <ActionDesactivee color="brick" reason={raisonValidation} onClick={() => setConfirmation('validation')}>
                  {t('e07.detailRecu.validerAnnulation')}
                </ActionDesactivee>
              </>
            )}
          </>
        }
      >
        <dl className={classes.details}>
          <div>
            <dt>{t('e07.detailRecu.champs.nature')}</dt>
            <dd>{t(`e07.recu.natures.${paiement.nature}`)}</dd>
          </div>
          <div>
            <dt>{t('e07.detailRecu.champs.tranche')}</dt>
            <dd>{libelleTranche(t, paiement)}</dd>
          </div>
          <div>
            <dt>{t('e07.detailRecu.champs.montant')}</dt>
            <dd className={etat === 'ANNULE' ? classes.struck : undefined}>{formatAmount(paiement.montant)}</dd>
          </div>
          <div>
            <dt>{t('e07.detailRecu.champs.date')}</dt>
            <dd>{formatDate(paiement.datePaiement)}</dd>
          </div>
          <div>
            <dt>{t('e07.detailRecu.champs.numero')}</dt>
            <dd>{numero}</dd>
          </div>
          <div>
            <dt>{t('e07.detailRecu.champs.banque')}</dt>
            <dd>{paiement.banque}</dd>
          </div>
          <div>
            <dt>{t('e07.detailRecu.champs.statut')}</dt>
            <dd>
              <StatusBadge tone={etat === 'VALIDE' ? 'success' : etat === 'ANNULE' ? 'danger' : 'warning'}>
                {t(`e07.recus.etats.${etat}`)}
              </StatusBadge>
            </dd>
          </div>
          <div>
            <dt>{t('e07.detailRecu.champs.saisiLe')}</dt>
            <dd>{formatDateTime(paiement.creeLe)}</dd>
          </div>
          {paiement.motifAnnulation && (
            <div className={classes.detailsWide}>
              <dt>{t('e07.detailRecu.champs.motifAnnulation')}</dt>
              <dd>{paiement.motifAnnulation}</dd>
            </div>
          )}
          {paiement.motifRefusAnnulation && (
            <div className={classes.detailsWide}>
              <dt>
                {t(etat === 'VALIDE' ? 'e07.detailRecu.champs.motifRefus' : 'e07.detailRecu.champs.motifRefusPrecedent')}
              </dt>
              <dd>{paiement.motifRefusAnnulation}</dd>
            </div>
          )}
        </dl>
      </FenetreDetail>

      <ConfirmationSensible
        opened={confirmation === 'demande'}
        onClose={fermerConfirmation}
        title={t('e07.detailRecu.confirmationDemande.titre', { numero })}
        consequences={t('e07.detailRecu.confirmationDemande.consequences')}
        confirmLabel={t('e07.detailRecu.demanderAnnulation')}
        confirmIcon="block"
        requireMotif
        submitting={demande.isPending}
        error={demande.error}
        onConfirm={(motif) =>
          demande.mutate(
            { id: paiement.id, motif, version: paiement.version },
            {
              onSuccess: () => {
                notifySuccess(t('e07.detailRecu.confirmationDemande.succes', { numero }));
                fermerConfirmation();
              },
            },
          )
        }
      />
      <ConfirmationSensible
        opened={confirmation === 'validation'}
        onClose={fermerConfirmation}
        title={t('e07.detailRecu.confirmationValidation.titre', { numero })}
        consequences={
          <>
            {t('e07.detailRecu.confirmationValidation.consequences')}
            {motifDemande}
          </>
        }
        confirmLabel={t('e07.detailRecu.validerAnnulation')}
        confirmIcon="check"
        requireAcknowledgement
        submitting={validation.isPending}
        error={validation.error}
        onConfirm={() =>
          validation.mutate(
            { id: paiement.id, version: paiement.version },
            {
              onSuccess: () => {
                notifySuccess(t('e07.detailRecu.confirmationValidation.succes', { numero }));
                fermerConfirmation();
              },
            },
          )
        }
      />
      <ConfirmationSensible
        opened={confirmation === 'refus'}
        onClose={fermerConfirmation}
        title={t('e07.detailRecu.confirmationRefus.titre', { numero })}
        consequences={
          <>
            {t('e07.detailRecu.confirmationRefus.consequences')}
            {motifDemande}
          </>
        }
        confirmLabel={t('e07.detailRecu.refuserAnnulation')}
        confirmIcon="undo"
        requireMotif
        submitting={refus.isPending}
        error={refus.error}
        onConfirm={(motif) =>
          refus.mutate(
            { id: paiement.id, motif, version: paiement.version },
            {
              onSuccess: () => {
                notifySuccess(t('e07.detailRecu.confirmationRefus.succes', { numero }));
                fermerConfirmation();
              },
            },
          )
        }
      />
    </>
  );
}
