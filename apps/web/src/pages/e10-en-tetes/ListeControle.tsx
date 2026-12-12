import type { Epreuve, Session } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useCommanderListe, usePointageAssociations, useTelechargerListeEpreuve } from '../../api/evaluations';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { notifyError, notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useUrlModal } from '../../components/useUrlModal';
import { useDroits } from '../../droits/useDroits';
import { formatDate } from '../../i18n/formats';
import classes from './PageEnTetes.module.css';
import { ETATS_PERMIS, etatPermis } from './useEpreuveCourante';

type Props = { epreuve: Epreuve; session: Session | undefined };

/**
 * Confidential control list (RG-31): the anonymity number + matricule + name list (F-22, with the control right
 * F-20 V), ordered by "Terminer la saisie" or printed again on demand, then confirm that the associations were
 * checked against the headers (F-25 E). Nothing is shown on screen.
 */
export function ListeControle({ epreuve, session }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const imprimer = useCommanderListe();
  const telecharger = useTelechargerListeEpreuve();
  const pointer = usePointageAssociations(epreuve);
  const confirmation = useUrlModal('pointage');
  const peutImprimer = can('F-22', 'E') && can('F-20', 'V');
  const peutPointer = can('F-25', 'E');
  if (!peutImprimer && !peutPointer) return null;

  const derniere = epreuve.listesControle.enTetes;
  const pointage = epreuve.associationsPointees;
  const raisonPointage = pointage
    ? t('e10.controle.dejaPointe', { date: formatDate(pointage.le), nom: pointage.par ?? '—' })
    : !etatPermis(session?.etat, ETATS_PERMIS.pointage)
      ? t('e10.raisons.etatPointage')
      : !epreuve.enTetesTermines
        ? t('e10.raisons.listeNonImprimee')
        : null;
  const fini = (pret: boolean) =>
    notifySuccess(t(pret ? 'e10.notifications.listeTelechargee' : 'e10.notifications.listeEnPreparation'));

  return (
    <section className={classes.carte} aria-label={t('e10.controle.titre')}>
      <header className={classes.carteEntete}>
        <h2 className={classes.carteTitreTexte}>{t('e10.controle.titre')}</h2>
        <StatusBadge tone="danger" icon={<Icon name="lock" size={14} />}>
          {t('e10.controle.confidentiel')}
        </StatusBadge>
      </header>
      {peutImprimer && (
        <Button
          size="md"
          fullWidth
          className={classes.boutonHaut}
          leftSection={<Icon name="print" size={20} />}
          loading={imprimer.isPending}
          onClick={() =>
            imprimer.mutate(
              { type: 'LISTE_ANONYMATS', parametres: { epreuve: epreuve.id } },
              { onSuccess: fini, onError: notifyError },
            )
          }
        >
          {t('e10.controle.imprimer')}
        </Button>
      )}
      {peutImprimer && derniere && (
        <Button
          variant="subtle"
          fullWidth
          leftSection={<Icon name="download" size={18} />}
          loading={telecharger.isPending}
          onClick={() =>
            telecharger.mutate(
              { editionId: derniere.editionId, nom: `${derniere.reference ?? 'liste-anonymats'}.pdf` },
              { onSuccess: fini, onError: notifyError },
            )
          }
        >
          {t('e10.controle.derniere', { date: formatDate(derniere.editeeLe) })}
        </Button>
      )}
      {peutPointer && (
        <ActionDesactivee
          variant="default"
          fullWidth
          reason={raisonPointage}
          leftSection={<Icon name="fact_check" size={20} />}
          onClick={() => confirmation.open()}
        >
          {t('e10.controle.pointer')}
        </ActionDesactivee>
      )}
      {pointage && (
        <p className={classes.aide}>
          {t('e10.controle.dejaPointe', { date: formatDate(pointage.le), nom: pointage.par ?? '—' })}
        </p>
      )}
      <ConfirmationSensible
        opened={confirmation.opened}
        onClose={confirmation.close}
        title={t('e10.controle.confirmationTitre', { code: epreuve.codeMatiere })}
        consequences={t('e10.controle.confirmationTexte')}
        confirmLabel={t('e10.controle.pointer')}
        confirmIcon="fact_check"
        requireAcknowledgement
        submitting={pointer.isPending}
        error={pointer.error}
        onConfirm={() =>
          pointer.mutate(undefined, {
            onSuccess: () => {
              confirmation.close();
              notifySuccess(t('e10.controle.pointe'));
            },
          })
        }
      />
    </section>
  );
}
