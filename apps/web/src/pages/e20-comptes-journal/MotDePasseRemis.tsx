import { Button, CopyButton, Group, Stack } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useEntetePublic } from '../../api/etablissement';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { ModalFrame } from '../../components/ModalFrame';
import { formatDateTime } from '../../i18n/formats';
import classes from './Comptes.module.css';

export type RemiseMotDePasse = { identifiant: string; nomComplet: string; motDePasse: string; le: string };

/**
 * Provisional password, shown once (É-20): copy, and a printable hand-over slip. It is never stored by the
 * interface nor put in the address; closing the modal forgets it.
 */
export function MotDePasseRemis({ remise, onClose }: { remise: RemiseMotDePasse | null; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { data: entete } = useEntetePublic();
  const en = i18n.language === 'en';
  return (
    <ModalFrame
      opened={!!remise}
      onClose={onClose}
      title={t('e20.remise.titre')}
      icon={<Icon name="key" size={20} color="var(--fseg-primary)" />}
      size="md"
      footer={
        <>
          <Button variant="default" leftSection={<Icon name="print" size={16} />} onClick={() => window.print()}>
            {t('e20.remise.imprimer')}
          </Button>
          <Button onClick={onClose}>{t('e20.remise.termine')}</Button>
        </>
      }
    >
      {remise && (
        <Stack gap="md">
          <Banner tone="warning">{t('e20.remise.uneSeuleFois')}</Banner>
          <dl className={classes.remise}>
            <dt>{t('e20.champs.identifiant')}</dt>
            <dd>{remise.identifiant}</dd>
            <dt>{t('e20.remise.motDePasse')}</dt>
            <dd>
              <Group gap="sm">
                <code className={classes.motDePasse}>{remise.motDePasse}</code>
                <CopyButton value={remise.motDePasse}>
                  {({ copied, copy }) => (
                    <Button
                      size="xs"
                      variant="default"
                      leftSection={<Icon name={copied ? 'check' : 'content_copy'} size={16} />}
                      onClick={copy}
                    >
                      {copied ? t('e20.remise.copie') : t('e20.remise.copier')}
                    </Button>
                  )}
                </CopyButton>
              </Group>
            </dd>
          </dl>
          <p className={classes.blocTexte}>{t('e20.remise.aChanger')}</p>

          <div className={classes.fiche} aria-hidden="true">
            <p className={classes.ficheEtablissement}>{en ? entete?.nomUniversiteEn : entete?.nomUniversiteFr}</p>
            <p className={classes.ficheEtablissement}>{en ? entete?.nomFaculteEn : entete?.nomFaculteFr}</p>
            <h2 className={classes.ficheTitre}>{t('e20.remise.ficheTitre')}</h2>
            <dl className={classes.remise}>
              <dt>{t('e20.champs.nomComplet')}</dt>
              <dd>{remise.nomComplet}</dd>
              <dt>{t('e20.champs.identifiant')}</dt>
              <dd>{remise.identifiant}</dd>
              <dt>{t('e20.remise.motDePasse')}</dt>
              <dd>
                <code className={classes.motDePasse}>{remise.motDePasse}</code>
              </dd>
              <dt>{t('e20.remise.le')}</dt>
              <dd>{formatDateTime(remise.le)}</dd>
            </dl>
            <p>{t('e20.remise.aChanger')}</p>
            <p>{t('e20.remise.confidentiel')}</p>
            <div className={classes.ficheSignatures}>
              <span>{t('e20.remise.signatureAgent')}</span>
              <span>{t('e20.remise.signatureAdministrateur')}</span>
            </div>
          </div>
        </Stack>
      )}
    </ModalFrame>
  );
}
