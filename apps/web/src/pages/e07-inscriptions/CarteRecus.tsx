import type { Paiement, SituationFinanciere } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { HistoriqueAnnees } from './HistoriqueAnnees';
import classes from './PageInscriptions.module.css';
import { TablePaiements } from './TablePaiements';

export type OngletRecus = 'annee' | 'historique';

type Props = {
  situation: SituationFinanciere;
  onglet: OngletRecus;
  onOngletChange: (onglet: OngletRecus) => void;
  onOpen: (paiement: Paiement) => void;
  highlightedId?: string | null;
  /** "Enregistrer un reçu" in the empty list (rule 6), when the account may do it. */
  onEnregistrer?: () => void;
};

/**
 * "Reçus de paiement" card (mockup V20): receipts of the year; when the student has earlier inscriptions, a tab
 * "Toutes les années" gives the history and the arrears (RG-42).
 */
export function CarteRecus({ situation, onglet, onOngletChange, onOpen, highlightedId, onEnregistrer }: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  const paiements = situation.paiements.filter((p) => p.inscriptionId === situation.inscriptionId);
  const avecHistorique = situation.historique.length > 1;
  const historique = avecHistorique && onglet === 'historique';

  return (
    <section aria-labelledby={titleId} className={classes.tableCard}>
      <div className={classes.tableHead}>
        <h2 id={titleId} className={`fseg-titre ${classes.headline}`}>
          {t('e07.recus.titre')}
        </h2>
        <span className={classes.count}>{t('e07.recus.compte', { count: paiements.length })}</span>
      </div>
      {avecHistorique && (
        <div role="tablist" aria-label={t('e07.recus.titre')} className={classes.tabs}>
          {(['annee', 'historique'] as const).map((o) => (
            <button
              key={o}
              type="button"
              role="tab"
              aria-selected={(o === 'historique') === historique}
              className={`${classes.tab} ${(o === 'historique') === historique ? classes.tabActive : ''}`}
              onClick={() => onOngletChange(o)}
            >
              {o === 'annee' ? situation.annee : t('e07.recus.ongletHistorique')}
            </button>
          ))}
        </div>
      )}
      {historique ? (
        <HistoriqueAnnees situation={situation} onOpen={onOpen} />
      ) : paiements.length ? (
        <TablePaiements paiements={paiements} onOpen={onOpen} highlightedId={highlightedId} />
      ) : (
        <EmptyState
          icon="receipt_long"
          title={t('e07.recus.vide.titre')}
          text={t('e07.recus.vide.texte', { annee: situation.annee })}
          action={
            onEnregistrer && (
              <Button leftSection={<Icon name="add_card" size={18} />} onClick={onEnregistrer}>
                {t('e07.actions.enregistrerRecu')}
              </Button>
            )
          }
        />
      )}
    </section>
  );
}
