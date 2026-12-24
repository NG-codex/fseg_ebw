import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError, saveFile } from '../../api/client';
import { telechargerEdition, useVerificationDocument } from '../../api/editions';
import { Banner } from '../../components/Banner';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifyError } from '../../components/notifications';
import { formatDate, formatTime } from '../../i18n/formats';
import classes from './Editions.module.css';
import { useLibelleParametres } from './useLibelleParametres';

/**
 * « Vérifier un document » (menace M-06, criterion 11): the document whose reference is printed in the footer, final or provisional (said outright),
 * its parameters, date, author, header version and the SHA-256 fingerprint of the archived PDF, which can be
 * reopened to compare with the paper presented. Each verification is logged by the server.
 */
export function VerificationDocument({ reference, onClose }: { reference: string; onClose: () => void }) {
  const { t } = useTranslation();
  const libelleParametres = useLibelleParametres();
  const { data, error, isLoading } = useVerificationDocument(reference);
  const [ouverture, setOuverture] = useState(false);
  const inconnu = error instanceof ApiError && error.status === 404;

  const provisoire = data?.statut === 'PROVISOIRE';

  const ouvrir = async () => {
    if (!data) return;
    setOuverture(true);
    try {
      const { blob, name = data.reference } = await telechargerEdition(data.editionId);
      const url = URL.createObjectURL(blob);
      const fenetre = window.open(url, '_blank', 'noopener');
      if (!fenetre) saveFile(blob, name);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      notifyError(e);
    } finally {
      setOuverture(false);
    }
  };

  return (
    <FenetreDetail
      opened
      onClose={onClose}
      size="md"
      title={t('e17.verification.titre', { reference })}
      error={inconnu ? null : error}
      actions={
        <>
          <Button variant="default" onClick={onClose}>
            {t('commun.actions.fermer')}
          </Button>
          {data && (
            <Button
              leftSection={<Icon name="picture_as_pdf" size={20} />}
              loading={ouverture}
              onClick={() => void ouvrir()}
            >
              {t(provisoire ? 'e17.verification.ouvrirProvisoire' : 'e17.verification.ouvrir')}
            </Button>
          )}
        </>
      }
    >
      {isLoading && <Loading />}
      {inconnu && <Banner tone="warning">{t('e17.verification.inconnu')}</Banner>}
      {provisoire && <Banner tone="warning">{t('e17.verification.avisProvisoire')}</Banner>}
      {data && (
        <dl className={classes.details}>
          <dt>{t('e17.verification.document')}</dt>
          <dd>{data.libelle}</dd>
          <dt>{t('e17.verification.statut')}</dt>
          <dd>{t(provisoire ? 'e17.statuts.provisoire' : 'e17.statuts.definitive')}</dd>
          <dt>{t('e17.verification.parametres')}</dt>
          <dd>{libelleParametres(data.parametres)}</dd>
          <dt>{t('e17.verification.date')}</dt>
          <dd>
            {t('e17.recentes.dateHeure', { date: formatDate(data.editeLe), heure: formatTime(new Date(data.editeLe)) })}
          </dd>
          <dt>{t('e17.verification.auteur')}</dt>
          <dd>{data.auteur}</dd>
          <dt>{t('e17.verification.versionEntete')}</dt>
          <dd>{data.versionEntete}</dd>
          <dt>{t('e17.verification.empreinte')}</dt>
          <dd className={`fseg-code ${classes.empreinte}`}>{data.empreinte}</dd>
        </dl>
      )}
    </FenetreDetail>
  );
}
