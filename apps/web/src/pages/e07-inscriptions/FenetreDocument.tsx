import type { DemandeEdition } from '@fseg/contrats';
import { Button, Progress } from '@mantine/core';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { saveFile } from '../../api/client';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { ModalError } from '../../components/ModalError';
import { ModalFrame } from '../../components/ModalFrame';
import { imprimerPdf } from '../e17-editions/imprimerPdf';
import { useProductionEdition } from '../e17-editions/useProductionEdition';
import classes from './PageInscriptions.module.css';

type Props = {
  /** The document to produce (reçu, certificat, relevé): sent once when the modal opens. */
  demande: DemandeEdition;
  titre: string;
  onClose: () => void;
};

/**
 * Preview of a student document (É-07): the server produces the PDF (deferred task, progress bar), the modal shows it
 * whole, then « Imprimer » and « Télécharger » act on that file. A refusal of the server (fees not paid, matricule
 * blocked…) is shown in the modal with its reason.
 */
export function FenetreDocument({ demande, titre, onClose }: Props) {
  const { t } = useTranslation();
  const production = useProductionEdition(t('e07.documents.pret', { document: titre }));
  const { produire, fichier, enCours, pourcentage, echec, erreur } = production;
  const lance = useRef(false);

  useEffect(() => {
    if (lance.current) return;
    lance.current = true;
    produire(demande, 'apercu');
  }, [produire, demande]);

  return (
    <ModalFrame
      opened
      onClose={onClose}
      size="lg"
      icon={<Icon name="description" size={22} />}
      title={titre}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            {t('commun.actions.fermer')}
          </Button>
          <Button
            variant="default"
            disabled={!fichier}
            leftSection={<Icon name="download" size={18} />}
            onClick={() => fichier && saveFile(fichier.blob, fichier.name)}
          >
            {t('commun.actions.telecharger')}
          </Button>
          <Button
            disabled={!fichier}
            leftSection={<Icon name="print" size={18} />}
            onClick={() => fichier && imprimerPdf(fichier.blob)}
          >
            {t('e07.documents.imprimer')}
          </Button>
        </>
      }
    >
      <ModalError error={erreur} />
      {echec && !erreur ? (
        <Banner tone="danger" title={t('e17.production.echec')}>
          {echec instanceof Error ? echec.message : t('e17.production.echecTexte')}
        </Banner>
      ) : enCours ? (
        <div className={classes.documentProgress} role="status" aria-live="polite">
          <Progress
            value={pourcentage}
            color="forest"
            size="lg"
            striped
            animated
            aria-label={t('e17.production.avancement')}
          />
          <span className={classes.muted}>{t('e17.production.enCours', { avancement: pourcentage })}</span>
        </div>
      ) : (
        fichier && (
          <iframe
            className={classes.documentFrame}
            title={t('e07.documents.cadre', { document: titre })}
            src={`${fichier.url}#view=FitH`}
          />
        )
      )}
    </ModalFrame>
  );
}
