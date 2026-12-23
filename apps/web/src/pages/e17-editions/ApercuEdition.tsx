import { Button, Progress } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { saveFile } from '../../api/client';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { ModalError } from '../../components/ModalError';
import { ApiError } from '../../api/client';
import { ManquesPv } from './ManquesPv';
import { manquesPv } from './manquesPv';
import classes from './Editions.module.css';
import type { Fichier } from './useProductionEdition';

type Props = {
  /** Label of the chosen document, for the frame title; undefined when nothing is chosen yet. */
  libelle: string | undefined;
  enCours: boolean;
  pourcentage: number;
  fichier: Fichier | null;
  /** The deferred task failed: its reason (ApiError), or true without one. */
  echec: unknown;
  erreur: unknown;
};

/**
 * Right column of É-17: first page of the PDF produced by the server (rendered from its templates, header and
 * footer injected, withheld results filtered — invariant 14), progress of the deferred task, download.
 */
export function ApercuEdition({ libelle, enCours, pourcentage, fichier, echec, erreur }: Props) {
  const { t } = useTranslation();
  return (
    <section className={classes.card} aria-labelledby="e17-apercu">
      <div className={`${classes.cardHeader} ${classes.cardHeaderCompact}`}>
        <h2 id="e17-apercu" className={classes.cardTitle}>
          {t('e17.apercu.titre')}
        </h2>
        {fichier && (
          <Button
            variant="subtle"
            size="compact-sm"
            leftSection={<Icon name="download" size={18} />}
            onClick={() => saveFile(fichier.blob, fichier.name)}
          >
            {t('commun.actions.telecharger')}
          </Button>
        )}
      </div>
      <div className={classes.preview}>
        <div className={classes.sheet}>
          {erreur instanceof ApiError && manquesPv(erreur) !== null ? (
            <div className={classes.progress}>
              <ManquesPv error={erreur} manques={manquesPv(erreur) ?? []} />
            </div>
          ) : erreur ? (
            <div className={classes.progress}>
              <ModalError error={erreur} />
            </div>
          ) : echec ? (
            <div className={classes.progress}>
              <Banner tone="danger" title={t('e17.production.echec')}>
                {echec instanceof Error ? echec.message : t('e17.production.echecTexte')}
              </Banner>
            </div>
          ) : enCours ? (
            <div className={classes.progress} role="status" aria-live="polite">
              <Progress
                value={pourcentage}
                color="forest"
                size="lg"
                striped
                animated
                aria-label={t('e17.production.avancement')}
              />
              <span className={classes.progressText}>{t('e17.production.enCours', { avancement: pourcentage })}</span>
            </div>
          ) : fichier ? (
            <iframe
              className={classes.frame}
              title={t('e17.apercu.cadre', { document: libelle ?? '' })}
              src={`${fichier.url}#page=1&toolbar=0&navpanes=0&view=FitH`}
            />
          ) : (
            <EmptyState icon="description" title={t('e17.apercu.videTitre')} text={t('e17.apercu.videTexte')} />
          )}
        </div>
      </div>
    </section>
  );
}
