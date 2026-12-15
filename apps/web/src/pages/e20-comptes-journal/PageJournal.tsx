import { Button, Select, TextInput } from '@mantine/core';
import { DatePickerInput, DatesProvider } from '@mantine/dates';
import { useDebouncedValue } from '@mantine/hooks';
import type { ColumnDef } from '@tanstack/react-table';
import 'dayjs/locale/fr';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useJournal, useVerifierJournal, type FiltresJournal, type LigneJournal } from '../../api/audit';
import { useComptes } from '../../api/comptes';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { PAGE_SIZE, TableauListe } from '../../components/TableauListe';
import { useDroits } from '../../droits/useDroits';
import { formatDateTime, formatNumber } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { CelluleAuteur } from './CelluleAuteur';
import classes from './Comptes.module.css';
import { useAuteurs } from './useAuteurs';
import { nomComplet } from './affichage';
import { libelleAction, tonAction, valeurJournal } from './valeurJournal';
import { ResultatVerificationJournal } from './ResultatVerificationJournal';

/** Codes known to the catalogue (`e20.journal.actions`, `e20.journal.objets`): the options of the filters. */
const codes = (valeur: unknown) => (valeur && typeof valeur === 'object' ? Object.keys(valeur) : []);

/**
 * É-20 Audit journal (`/administration/journal`, F-55), mockup V38: filters and read-only table; no write
 * action exists (criterion 4). « Vérifier l'intégrité » asks the server to recompute the fingerprint chain (C17). RE only receives the examination objects: the server filters. The journal gives
 * the author's account id: the accounts list names it when it may be read (F-52).
 */
export function PageJournal() {
  const { t, i18n } = useTranslation();
  const [periode, setPeriode] = useState<[string | null, string | null]>([null, null]);
  const [utilisateur, setUtilisateur] = useState<string | null>(null);
  const [action, setAction] = useState<string | null>(null);
  const [objet, setObjet] = useState<string | null>(null);
  const [recherche, setRecherche] = useState('');
  const [rechercheDifferee] = useDebouncedValue(recherche.trim(), 400);
  const [page, setPage] = useState(1);
  const { can } = useDroits();
  const { data: comptes } = useComptes({}, can('F-52'));
  const auteur = useAuteurs();
  const verification = useVerifierJournal();

  const filtres: FiltresJournal = {
    du: periode[0] ?? undefined,
    // The end of the period includes its whole day.
    au: periode[1] ? `${periode[1]}T23:59:59` : undefined,
    utilisateur: utilisateur ?? undefined,
    action: action ?? undefined,
    objet: objet ?? undefined,
    objetId: rechercheDifferee || undefined,
    page,
    taille: PAGE_SIZE,
  };
  // A period is sent once both ends are chosen.
  const periodeIncomplete = !!periode[0] !== !!periode[1];
  const { data, isLoading, isPlaceholderData } = useJournal(filtres, !periodeIncomplete);
  const filtre = !!(periode[0] || utilisateur || action || objet || rechercheDifferee);
  // Summary sentence (v3): operations recorded, or what the filters keep; the journal is read only.
  const sousTitre =
    data &&
    (filtre
      ? t('e20.journal.sousTitreFiltre', { count: data.total, n: formatNumber(data.total) })
      : t('e20.journal.sousTitre', { count: data.total, n: formatNumber(data.total) }));
  const changer =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPage(1);
    };

  const columns = useMemo<ColumnDef<LigneJournal, unknown>[]>(
    () => [
      {
        id: 'date',
        header: t('e20.journal.colonnes.date'),
        accessorFn: (l) => l.date,
        cell: ({ row }) => <span className={classes.nombres}>{formatDateTime(row.original.date)}</span>,
      },
      {
        id: 'utilisateur',
        header: t('e20.journal.colonnes.utilisateur'),
        accessorFn: (l) => auteur(l.utilisateurId)?.identifiant ?? l.utilisateurId ?? '',
        cell: ({ row }) => (
          <CelluleAuteur id={row.original.utilisateurId} auteur={auteur(row.original.utilisateurId)} />
        ),
      },
      {
        id: 'action',
        header: t('e20.journal.colonnes.action'),
        accessorFn: (l) => l.action,
        cell: ({ row }) => (
          <StatusBadge tone={tonAction(row.original.action)}>{libelleAction(row.original.action, t)}</StatusBadge>
        ),
      },
      {
        id: 'objet',
        header: t('e20.journal.colonnes.objet'),
        enableSorting: false,
        cell: ({ row }) => (
          <span className={classes.objet} title={row.original.objetId}>
            {t(`e20.journal.objets.${row.original.objet}`, { defaultValue: row.original.objet })}{' '}
            <span className="fseg-code">{row.original.objetId.slice(0, 8)}</span>
          </span>
        ),
      },
      {
        id: 'ancienne',
        header: () => <span className={classes.enteteCourt}>{t('e20.journal.colonnes.ancienneValeur')}</span>,
        enableSorting: false,
        cell: ({ row }) => <span className={classes.secondaire}>{valeurJournal(row.original.ancienneValeur, t)}</span>,
      },
      {
        id: 'nouvelle',
        header: () => <span className={classes.enteteCourt}>{t('e20.journal.colonnes.nouvelleValeur')}</span>,
        enableSorting: false,
        cell: ({ row }) => <span className={classes.valeur}>{valeurJournal(row.original.nouvelleValeur, t)}</span>,
      },
      {
        id: 'motif',
        header: t('e20.journal.colonnes.motif'),
        enableSorting: false,
        cell: ({ row }) => <span className={classes.motif}>{row.original.motif ?? '—'}</span>,
      },
      {
        id: 'ip',
        header: t('e20.journal.colonnes.adresseIp'),
        enableSorting: false,
        cell: ({ row }) => <span className={classes.nombres}>{row.original.adresseIp ?? '—'}</span>,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `auteur` changes with the accounts list
    [t, comptes],
  );

  return (
    <>
      <PageHeader
        title={t('e20.journal.titre')}
        subtitle={sousTitre}
        breadcrumbs={[{ label: t('menu.administration') }, { label: t('e20.journal.titre') }]}
        actions={
          <Button
            variant="default"
            leftSection={<Icon name="verified_user" size={18} />}
            loading={verification.isPending}
            onClick={() => verification.mutate()}
          >
            {t('e20.journal.verification.bouton')}
          </Button>
        }
      />
      <ResultatVerificationJournal resultat={verification.data} error={verification.error} />

      <div className={classes.journal}>
        <TableauListe
          dense
          columns={columns}
          data={data?.elements ?? []}
          getRowId={(l) => l.id}
          filters={
            <div className={classes.filtresJournal}>
              <TextInput
                aria-label={t('e20.journal.filtres.recherche')}
                placeholder={t('e20.journal.filtres.recherche')}
                leftSection={<Icon name="search" size={18} />}
                value={recherche}
                onChange={(e) => {
                  setRecherche(e.currentTarget.value);
                  setPage(1);
                }}
              />
              <DatesProvider settings={{ locale: i18n.language }}>
                <DatePickerInput
                  type="range"
                  aria-label={t('e20.journal.filtres.periode')}
                  placeholder={t('e20.journal.filtres.toutePeriode')}
                  valueFormat="DD/MM/YYYY"
                  clearable
                  allowSingleDateInRange
                  value={periode}
                  onChange={changer(setPeriode)}
                  leftSection={<Icon name="calendar_month" size={18} />}
                />
              </DatesProvider>
              <Select
                aria-label={t('e20.journal.filtres.utilisateur')}
                placeholder={t('e20.journal.filtres.tousUtilisateurs')}
                searchable
                clearable
                disabled={!comptes}
                value={utilisateur}
                onChange={changer(setUtilisateur)}
                data={(comptes ?? []).map((u) => ({ value: u.id, label: `${u.identifiant} (${nomComplet(u)})` }))}
              />
              <Select
                aria-label={t('e20.journal.filtres.action')}
                placeholder={t('e20.journal.filtres.toutesActions')}
                searchable
                clearable
                value={action}
                onChange={changer(setAction)}
                data={codes(t('e20.journal.actions', { returnObjects: true })).map((a) => ({
                  value: a,
                  label: libelleAction(a, t),
                }))}
              />
              <Select
                aria-label={t('e20.journal.filtres.objet')}
                placeholder={t('e20.journal.filtres.tousObjets')}
                searchable
                clearable
                value={objet}
                onChange={changer(setObjet)}
                data={codes(t('e20.journal.objets', { returnObjects: true })).map((o) => ({
                  value: o,
                  label: t(`e20.journal.objets.${o}`, { defaultValue: o }),
                }))}
              />
            </div>
          }
          loading={isLoading}
          refreshing={isPlaceholderData}
          empty={{ title: t('commun.liste.videFiltre') }}
          pagination={data && { total: data.total, page, onPageChange: setPage }}
          ariaLabel={t('e20.journal.tableau')}
        />
      </div>
    </>
  );
}
