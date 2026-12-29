import type { Session, SuiviSession } from '@fseg/contrats';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useDroits } from '../../droits/useDroits';
import { formatPercent } from '../../i18n/formats';
import { BoutonGenererEpreuves } from './BoutonGenererEpreuves';
import { rangEtat } from './sessionRules';
import classes from './suivi.module.css';

type Epreuve = SuiviSession['completude']['epreuves'][number];

/** Copies not yet marked nor declared absent. */
const manquantes = (e: Epreuve) => Math.max(e.copies - e.notees - e.absentes, 0);

/** Share entered, rounded down so that 100 % means complete (only when copies are expected). */
const tauxSaisie = (saisies: number, total: number, decimales = 0) =>
  Math.floor((saisies / total) * 100 * 10 ** decimales) / 10 ** decimales;

type Props = { session: Session | undefined; suivi: SuiviSession | undefined };

/**
 * Completeness per épreuve (É-13): TD marks still missing, exam copies marked or absent out of the copies,
 * anonymity (lifted for the whole session), share entered. With F-76 E, « Générer les épreuves » builds the missing ones.
 */
export function BlocCompletude({ session, suivi }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const generer = session && can('F-76', 'E') ? <BoutonGenererEpreuves session={session} /> : undefined;
  const epreuves = useMemo(() => suivi?.completude.epreuves ?? [], [suivi]);
  const anonymatLeve = !!session && rangEtat(session.etat) >= rangEtat('ANONYMAT_LEVE');
  const total = epreuves.reduce((s, e) => s + e.copies, 0);
  const saisies = epreuves.reduce((s, e) => s + e.notees + e.absentes, 0);

  const columns = useMemo<ColumnDef<Epreuve, unknown>[]>(
    () => [
      {
        id: 'epreuve',
        header: t('e13.completude.colonnes.epreuve'),
        cell: ({ row: { original: e } }) => (
          <>
            <p className={`fseg-code ${classes.code}`}>{e.code}</p>
            <p className={classes.matiere}>{e.intitule}</p>
          </>
        ),
      },
      {
        id: 'td',
        header: t('e13.completude.colonnes.td'),
        meta: { alignRight: true },
        cell: ({ row: { original: e } }) =>
          e.tdManquants > 0 ? (
            <span className={classes.incomplet}>{t('e13.completude.tdManquants', { count: e.tdManquants })}</span>
          ) : (
            t('e13.completude.tdComplets')
          ),
      },
      {
        id: 'examen',
        header: t('e13.completude.colonnes.examen'),
        meta: { alignRight: true },
        cell: ({ row: { original: e } }) => (
          <span
            className={`${classes.nombre} ${manquantes(e) > 0 ? classes.incomplet : ''}`}
          >{`${e.notees + e.absentes} / ${e.copies}`}</span>
        ),
      },
      {
        id: 'anonymat',
        header: t('e13.completude.colonnes.anonymat'),
        cell: () => t(anonymatLeve ? 'e13.completude.leve' : 'e13.completude.nonLeve'),
      },
      {
        id: 'completude',
        header: t('e13.completude.colonnes.completude'),
        cell: ({ row: { original: e } }) => {
          // No copy expected yet (session just opened): nothing to show as complete (test report 6.2-a).
          if (e.copies === 0) return <StatusBadge tone="neutral">{t('e13.completude.aucuneCopie')}</StatusBadge>;
          const taux = formatPercent(tauxSaisie(e.notees + e.absentes, e.copies));
          const manque = manquantes(e);
          return manque === 0 ? (
            <StatusBadge tone="success">{taux}</StatusBadge>
          ) : (
            <StatusBadge tone="warning">{t('e13.completude.manquantes', { taux, count: manque })}</StatusBadge>
          );
        },
      },
    ],
    [t, anonymatLeve],
  );

  return (
    <TableauListe
      ariaLabel={t('e13.completude.aria')}
      title={t('e13.completude.titre')}
      count={
        epreuves.length > 0
          ? total === 0
            ? t('e13.completude.compteSansCopie', { count: epreuves.length })
            : t('e13.completude.compte', {
                count: epreuves.length,
                taux: formatPercent(tauxSaisie(saisies, total, 1), 1),
              })
          : undefined
      }
      actions={generer}
      columns={columns}
      data={epreuves}
      getRowId={(e) => e.epreuveId}
      striped
      empty={{ title: t('e13.completude.vide'), text: t('e13.completude.videTexte') }}
    />
  );
}
