import type { CoherenceEpreuve, Epreuve } from '@fseg/contrats';
import { ActionIcon, Button, Tooltip } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge, type Tone } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { formatDate, localized } from '../../i18n/formats';
import { aTrancher, bilanEffectifs } from '../e10-en-tetes/effectifs';
import { presentsEpreuve } from '../e10-en-tetes/presents';
import { etatAnonymat, nombreAnomalies, statutEpreuve, type StatutEpreuve } from './etatsEpreuve';
import classes from './PageControle.module.css';

const TONS: Record<StatutEpreuve, Tone> = {
  LEVE: 'primary',
  CONTROLEE: 'success',
  PRETE: 'success',
  INCOMPLET: 'warning',
  EN_SAISIE: 'info',
};

type Props = {
  epreuves: Epreuve[];
  /** Coherence of the numbers per épreuve (RG-58, `GET /sessions/{id}/coherence`); absent: not read or not loaded. */
  coherences?: ReadonlyMap<string, CoherenceEpreuve>;
  loading: boolean;
  /** Opens the detail of an épreuve (control right only: it shows the marks). */
  onOuvrir?: (epreuve: Epreuve) => void;
  /** Prints the anonymity number + mark list (F-24); absent: column hidden. */
  onImprimer?: (epreuve: Epreuve) => void;
  impressionEnCours: string | null;
  /** Lifts the anonymity of a ready épreuve (F-26 E); absent: no button in the anonymity column. */
  onLever?: (epreuve: Epreuve) => void;
};

/**
 * Épreuves of the session (mockup V30): counters, the two checks of RG-31 with date and author, status and the
 * anonymity number + mark list. The status also flags the épreuves whose numbers do not match (RG-58): alerts, a
 * copy the examinations officer has to decide on, a student proposed. No identity is shown in this table.
 */
export function TableauEpreuves({
  epreuves,
  coherences,
  loading,
  onOuvrir,
  onImprimer,
  impressionEnCours,
  onLever,
}: Props) {
  const { t } = useTranslation();
  const columns = useMemo<ColumnDef<Epreuve, unknown>[]>(() => {
    const pointe = (fait: boolean, haut: string, bas: string) => (
      <span className={classes.pointage}>
        <Icon
          name={fait ? 'check_circle' : 'radio_button_unchecked'}
          size={20}
          filled={fait}
          color={fait ? 'var(--fseg-primary)' : 'var(--fseg-border-hairline)'}
        />
        <span>
          <span className={fait ? classes.pointageFait : classes.pointageAttente}>{haut}</span>
          <span className={classes.secondaire}>{bas}</span>
        </span>
      </span>
    );
    const colonnes: ColumnDef<Epreuve, unknown>[] = [
      {
        id: 'matiere',
        header: t('e12.colonnes.matiere'),
        accessorFn: (e) => e.codeMatiere,
        cell: ({ row: { original: e } }) => (
          <span className={classes.matiere}>
            <span className={classes.matiereTitre}>
              <span className={`fseg-code ${classes.code}`}>{e.codeMatiere}</span>
              <span>{localized(e.intitule, e.intituleEn)}</span>
            </span>
            <span className={classes.secondaire}>{e.formations.join(' · ')}</span>
          </span>
        ),
      },
      {
        id: 'etat',
        // Status right after the matière, so that it is read without scrolling at 1366 px (test report 6.29-a).
        header: t('e12.colonnes.etat'),
        accessorFn: (e) => statutEpreuve(e),
        cell: ({ row: { original: e } }) => {
          const statut = statutEpreuve(e);
          const anomalies = nombreAnomalies(e);
          const coherence = coherences?.get(e.id);
          const alertes = coherence ? bilanEffectifs(coherence).alertes : 0;
          return (
            <span className={classes.etat}>
              <StatusBadge tone={TONS[statut]}>{t(`e12.statuts.${statut}`)}</StatusBadge>
              {anomalies > 0 && <StatusBadge tone="danger">{t('e12.anomalies', { count: anomalies })}</StatusBadge>}
              {alertes > 0 && <StatusBadge tone="danger">{t('e12.effectifs.alertes', { count: alertes })}</StatusBadge>}
              {coherence && aTrancher(coherence) && (
                <StatusBadge tone="warning">{t('e12.effectifs.aTrancher')}</StatusBadge>
              )}
              {coherence?.identification.resolution === 'PROPOSITION' && (
                <StatusBadge tone="info">{t('e12.effectifs.proposition')}</StatusBadge>
              )}
            </span>
          );
        },
      },
      {
        id: 'copies',
        header: t('e12.colonnes.copies'),
        accessorFn: (e) => e.compteurs.copies,
        meta: { alignRight: true },
      },
      {
        id: 'notees',
        header: t('e12.colonnes.notees'),
        accessorFn: (e) => e.compteurs.notees,
        meta: { alignRight: true },
      },
      {
        id: 'absentes',
        header: t('e12.colonnes.absentes'),
        accessorFn: (e) => e.compteurs.absentes,
        meta: { alignRight: true },
      },
      {
        id: 'presents',
        header: t('e12.colonnes.presents'),
        accessorFn: (e) => presentsEpreuve(e).presents,
        meta: { alignRight: true },
        cell: ({ row: { original: e } }) => {
          const { presents, ecart } = presentsEpreuve(e);
          if (presents === null) return <StatusBadge tone="neutral">{t('e12.presents.nonSaisi')}</StatusBadge>;
          return ecart === 0 ? (
            presents
          ) : (
            <span className={classes.etat}>
              {presents}
              <StatusBadge tone="danger">
                {t('e12.presents.ecart', { ecart: ecart !== null && ecart > 0 ? `+${ecart}` : ecart })}
              </StatusBadge>
            </span>
          );
        },
      },
      {
        id: 'associations',
        header: t('e12.colonnes.associations'),
        enableSorting: false,
        cell: ({ row: { original: e } }) =>
          e.associationsPointees
            ? pointe(true, formatDate(e.associationsPointees.le), e.associationsPointees.par ?? '—')
            : pointe(false, t('e12.pointage.aPointer'), '—'),
      },
      {
        id: 'notesPointees',
        header: t('e12.colonnes.notesPointees'),
        enableSorting: false,
        cell: ({ row: { original: e } }) =>
          e.notesPointees
            ? pointe(
                true,
                t('e12.pointage.fiche', { reference: e.notesPointees.referenceFicheReport ?? '—' }),
                t('e12.pointage.pointee'),
              )
            : pointe(false, t('e12.pointage.enAttente'), t('e12.pointage.refRequise')),
      },
    ];
    colonnes.push({
      id: 'anonymat',
      header: t('e12.colonnes.etatAnonymat'),
      // Anonymity and the print action stay in view on the right when the table scrolls (test report 6.29-a).
      meta: { figee: true },
      accessorFn: (e) => etatAnonymat(e).statut,
      cell: ({ row: { original: e } }) => {
        const { statut, manques } = etatAnonymat(e);
        if (statut === 'LEVE') return <StatusBadge tone="primary">{t('e12.anonymat.LEVE')}</StatusBadge>;
        if (statut === 'MANQUE')
          return (
            <span className={classes.secondaire}>
              {t('e12.anonymat.manque', { liste: manques.map((m) => t(`e12.anonymat.manques.${m}`)).join(', ') })}
            </span>
          );
        return onLever ? (
          <Button
            size="xs"
            color="brick"
            variant="light"
            leftSection={<Icon name="lock_open" size={16} />}
            onClick={(ev) => {
              ev.stopPropagation();
              onLever(e);
            }}
          >
            {t('e12.anonymat.lever')}
          </Button>
        ) : (
          <StatusBadge tone="success">{t('e12.anonymat.PRETE')}</StatusBadge>
        );
      },
    });
    if (onImprimer)
      colonnes.push({
        id: 'action',
        header: t('e12.colonnes.action'),
        enableSorting: false,
        meta: { alignRight: true, figee: true },
        // An icon with its full label as tooltip and accessible name: the long label made the table too wide.
        cell: ({ row: { original: e } }) => (
          <Tooltip label={t('e12.actions.imprimerListe')} withArrow>
            <ActionIcon
              variant="default"
              size="lg"
              aria-label={t('e12.actions.imprimerListe')}
              loading={impressionEnCours === e.id}
              onClick={(ev) => {
                ev.stopPropagation();
                onImprimer(e);
              }}
            >
              <Icon name="print" size={18} />
            </ActionIcon>
          </Tooltip>
        ),
      });
    return colonnes;
  }, [t, coherences, onImprimer, impressionEnCours, onLever]);

  return (
    <TableauListe
      columns={columns}
      data={epreuves}
      getRowId={(e) => e.id}
      title={t('e12.tableau.titre')}
      loading={loading}
      onRowClick={onOuvrir}
      empty={{ title: t('e12.vide.titre'), text: t('e12.vide.texte') }}
      ariaLabel={t('e12.aria.tableau')}
    />
  );
}
