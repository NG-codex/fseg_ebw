import type { SituationFinanciere } from '@fseg/contrats';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Icon } from '../../components/Icon';
import { formatAmount } from '../../i18n/formats';
import classes from './PageInscriptions.module.css';

export type DocumentEtudiant = 'CERTIFICAT_SCOLARITE' | 'RELEVE_NOTES';

type Props = { situation: SituationFinanciere; onOuvrir: (document: DocumentEtudiant) => void };

/**
 * Documents of the student for the year (F-42): certificate of enrolment once allowed to sit the first semester
 * (RG-54), transcript once the university fees are fully paid and the results not withheld (RG-55). A button the
 * situation does not allow stays visible with its reason; the server checks again when the document is asked.
 */
export function CarteDocuments({ situation, onOuvrir }: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  const raisonCertificat = situation.autorisations.semestre1.autorise ? null : t('e07.documents.raisons.certificat');
  const raisonReleve =
    situation.droits.solde > 0
      ? t('e07.documents.raisons.droits', { montant: formatAmount(situation.droits.solde) })
      : situation.retenues.length > 0
        ? t('e07.documents.raisons.retenues')
        : null;

  return (
    <section aria-labelledby={titleId} className={`${classes.card} ${classes.documents}`}>
      <div>
        <h2 id={titleId} className={`fseg-titre ${classes.headline}`}>
          {t('e07.documents.titre')}
        </h2>
        <p className={classes.muted}>{t('e07.documents.aide')}</p>
      </div>
      <div className={classes.documentsActions}>
        <ActionDesactivee
          variant="default"
          leftSection={<Icon name="workspace_premium" size={18} />}
          reason={raisonCertificat}
          onClick={() => onOuvrir('CERTIFICAT_SCOLARITE')}
        >
          {t('editions.libelles.CERTIFICAT_SCOLARITE')}
        </ActionDesactivee>
        <ActionDesactivee
          variant="default"
          leftSection={<Icon name="description" size={18} />}
          reason={raisonReleve}
          onClick={() => onOuvrir('RELEVE_NOTES')}
        >
          {t('editions.libelles.RELEVE_NOTES')}
        </ActionDesactivee>
      </div>
    </section>
  );
}
