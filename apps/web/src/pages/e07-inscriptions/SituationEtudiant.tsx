import type { Paiement, SituationFinanciere } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useProgramme } from '../../api/parcours';
import { Banner } from '../../components/Banner';
import { useDroits } from '../../droits/useDroits';
import { formatAmount } from '../../i18n/formats';
import { CarteDocuments, type DocumentEtudiant } from './CarteDocuments';
import { CarteIdentite } from './CarteIdentite';
import { CarteRecus, type OngletRecus } from './CarteRecus';
import { CarteSituation } from './CarteSituation';
import classes from './PageInscriptions.module.css';

type Props = {
  situation: SituationFinanciere;
  onglet: OngletRecus;
  onOngletChange: (onglet: OngletRecus) => void;
  onOpenRecu: (paiement: Paiement) => void;
  highlightedId?: string | null;
  onEnregistrer?: () => void;
  /** Opens the preview of a document of the student; absent without the right to issue them (F-42 E, F-44 E). */
  onDocument?: (document: DocumentEtudiant) => void;
};

/**
 * Detail of an inscription (mockup V20): identity, situation of the year, arrears, programme to validate, documents of
 * the student (certificate, transcript), receipts.
 */
export function SituationEtudiant({
  situation,
  onglet,
  onOngletChange,
  onOpenRecu,
  highlightedId,
  onEnregistrer,
  onDocument,
}: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { data: programme } = useProgramme(situation.inscriptionId, situation.statut !== 'NOUVEAU' && can('F-58'));
  const programmeAValider = !!programme && programme.validationRequise && !programme.valideLe;

  return (
    <>
      {situation.arrieres > 0 && (
        <Banner
          tone="warning"
          action={
            situation.historique.length > 1 && (
              <Button size="xs" variant="default" onClick={() => onOngletChange('historique')}>
                {t('e07.situation.voirHistorique')}
              </Button>
            )
          }
        >
          {t('e07.situation.arriere', { montant: formatAmount(situation.arrieres) })}
        </Banner>
      )}
      {programmeAValider && (
        <Banner
          tone="info"
          action={
            can('F-58') && (
              <Button
                size="xs"
                variant="default"
                component={Link}
                to={`/etudiants/${situation.etudiantId}/parcours?inscription=${situation.inscriptionId}`}
              >
                {t('e07.situation.ouvrirParcours')}
              </Button>
            )
          }
        >
          {t('e07.situation.programme')}
        </Banner>
      )}
      <div className={classes.grid}>
        <CarteIdentite situation={situation} />
        <CarteSituation situation={situation} />
      </div>
      {onDocument && <CarteDocuments situation={situation} onOuvrir={onDocument} />}
      <CarteRecus
        situation={situation}
        onglet={onglet}
        onOngletChange={onOngletChange}
        onOpen={onOpenRecu}
        highlightedId={highlightedId}
        onEnregistrer={onEnregistrer}
      />
    </>
  );
}
