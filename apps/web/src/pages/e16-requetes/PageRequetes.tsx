import type { Requete } from '@fseg/contrats';
import { Button, Select, TextInput } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useSessions } from '../../api/referentiel';
import { useRequetes } from '../../api/requetes';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { formatDate } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { useLibelleSession } from '../e13-suivi-session/useLibelleSession';
import { FenetreDetailRequete } from './FenetreDetailRequete';
import { FenetreNouvelleRequete } from './FenetreNouvelleRequete';
import { aTraiter, estStatut, joursRestants, STATUTS, TONS_STATUT } from './requetes';
import classes from './Requetes.module.css';

const normaliser = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * É-16 - Students' requests (F-37 to F-39, RG-15, mockup V34): the requests of the sessions of the year, filtered by
 * session and status (sent to the server, address `?session=&statut=`), subject and student (matricule or name, on
 * the list served). The registry records a request (F-37 E); a row opens the detail, where the examinations officer
 * handles it (F-38 V). Each action is shown only with its right; the server decides (invariant 4).
 */
export function PageRequetes() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee } = useAnnee();
  const libelle = useLibelleSession();
  const [params, setParams] = useSearchParams();
  const detail = useUrlModal('requete');
  const [creation, setCreation] = useState(false);
  const sessions = useSessions(annee?.id);
  const sessionsAnnee = useMemo(() => sessions.data ?? [], [sessions.data]);
  const sessionParam = params.get('session');
  const sessionId = sessionsAnnee.some((s) => s.id === sessionParam) ? sessionParam! : undefined;
  const statutParam = params.get('statut');
  const statut = estStatut(statutParam) ? statutParam : undefined;
  const matiereId = params.get('matiere');
  const recherche = params.get('q') ?? '';
  const query = useRequetes({ sessionId, statut }, sessions.isSuccess);

  const libelleSession = useMemo(() => {
    const parId = new Map(sessionsAnnee.map((s) => [s.id, libelle.court(s)]));
    return (id: string) => parId.get(id) ?? '';
  }, [sessionsAnnee, libelle]);

  // Requests of the sessions of the year shown in the header (the API has no year filter).
  const deLAnnee = useMemo(() => {
    const ids = new Set(sessionsAnnee.map((s) => s.id));
    return (query.data ?? []).filter((r) => ids.has(r.sessionId));
  }, [query.data, sessionsAnnee]);
  const matieres = useMemo(
    () =>
      [...new Map(deLAnnee.map((r) => [r.matiereId, r.matiere])).entries()]
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [deLAnnee],
  );
  const requetes = useMemo(() => {
    const q = normaliser(recherche.trim());
    return deLAnnee.filter(
      (r) =>
        (!matiereId || r.matiereId === matiereId) &&
        (!q || normaliser(`${r.matricule} ${r.nom}`).includes(q) || normaliser(r.numero ?? '').includes(q)),
    );
  }, [deLAnnee, matiereId, recherche]);
  const enAttente = requetes.filter(aTraiter).length;
  // Sessions that take a request: published (state table, `TRAITER_REQUETE`); the server checks it again.
  const ouvertes = sessionsAnnee.filter((s) => s.actionsPermises.includes('TRAITER_REQUETE'));

  const filtrer = (nom: string, valeur: string | null) =>
    setParams(
      (actuels) => {
        const suivants = new URLSearchParams(actuels);
        if (valeur) suivants.set(nom, valeur);
        else suivants.delete(nom);
        return suivants;
      },
      { replace: true },
    );

  const columns = useMemo<ColumnDef<Requete, unknown>[]>(
    () => [
      {
        id: 'numero',
        header: t('e16.colonnes.numero'),
        accessorFn: (r) => r.numero,
        cell: ({ row: { original: r } }) => <span className="fseg-code">{r.numero}</span>,
      },
      {
        id: 'date',
        header: t('e16.colonnes.date'),
        accessorFn: (r) => r.recueLe,
        cell: (c) => formatDate(c.row.original.recueLe),
      },
      {
        id: 'etudiant',
        header: t('e16.colonnes.etudiant'),
        accessorFn: (r) => r.nom,
        cell: ({ row: { original: r } }) => (
          <span className={classes.deuxLignes}>
            <span>{r.nom}</span>
            <span className={`${classes.secondaire} fseg-code`}>{r.matricule}</span>
          </span>
        ),
      },
      {
        id: 'session',
        header: t('e16.colonnes.session'),
        accessorFn: (r) => libelleSession(r.sessionId),
        cell: (c) => <span className={classes.nowrap}>{libelleSession(c.row.original.sessionId)}</span>,
      },
      { id: 'matiere', header: t('e16.colonnes.matiere'), accessorFn: (r) => r.matiere },
      {
        id: 'motif',
        header: t('e16.colonnes.motif'),
        enableSorting: false,
        cell: ({ row: { original: r } }) => (
          <span className={classes.extrait} title={r.motif}>
            {r.motif}
          </span>
        ),
      },
      {
        id: 'statut',
        header: t('e16.colonnes.statut'),
        accessorFn: (r) => r.statut,
        cell: ({ row: { original: r } }) => (
          <StatusBadge tone={TONS_STATUT[r.statut]}>{t(`e16.statuts.${r.statut}`)}</StatusBadge>
        ),
      },
      {
        id: 'delai',
        header: t('e16.colonnes.delai'),
        accessorFn: (r) => (aTraiter(r) ? (joursRestants(r.dateLimite) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_VALUE),
        cell: ({ row: { original: r } }) => {
          if (!aTraiter(r)) return <span className={classes.secondaire}>{t('e16.delai.clos')}</span>;
          const jours = joursRestants(r.dateLimite);
          if (jours === null) return <span className={classes.secondaire}>{t('e16.delai.nonFixe')}</span>;
          if (jours < 0) return <span className={classes.echu}>{t('e16.delai.echu')}</span>;
          return <span className={classes.nowrap}>{t('e16.delai.jours', { count: jours })}</span>;
        },
      },
    ],
    [t, libelleSession],
  );

  return (
    <>
      <PageHeader
        title={t('e16.titre')}
        subtitle={query.data ? t('e16.sousTitre', { count: requetes.length, enAttente }) : t('e16.sousTitreAttente')}
        actions={
          can('F-37', 'E') && (
            <Button leftSection={<Icon name="add_circle" size={18} />} onClick={() => setCreation(true)}>
              {t('e16.actions.nouvelle')}
            </Button>
          )
        }
      />

      <TableauListe
        columns={columns}
        data={requetes}
        getRowId={(r) => r.id}
        title={t('e16.liste.titre')}
        count={t('e16.liste.compte', { count: requetes.length, enAttente })}
        loading={sessions.isLoading || query.isLoading}
        error={sessions.error ?? query.error}
        onRetry={() => void (sessions.error ? sessions.refetch() : query.refetch())}
        onRowClick={(r) => detail.open(r.id)}
        selectedRowId={detail.value}
        filters={
          <div className={classes.filtres}>
            <Select
              aria-label={t('e16.filtres.session')}
              placeholder={t('e16.filtres.toutesSessions')}
              clearable
              w={220}
              data={sessionsAnnee.map((s) => ({ value: s.id, label: libelle.court(s) }))}
              value={sessionId ?? null}
              onChange={(v) => filtrer('session', v)}
            />
            <Select
              aria-label={t('e16.filtres.statut')}
              placeholder={t('e16.filtres.tousStatuts')}
              clearable
              w={180}
              data={STATUTS.map((s) => ({ value: s, label: t(`e16.statuts.${s}`) }))}
              value={statut ?? null}
              onChange={(v) => filtrer('statut', v)}
            />
            <Select
              aria-label={t('e16.filtres.matiere')}
              placeholder={t('e16.filtres.toutesMatieres')}
              clearable
              searchable
              w={260}
              data={matieres}
              value={matiereId && matieres.some((m) => m.value === matiereId) ? matiereId : null}
              onChange={(v) => filtrer('matiere', v)}
            />
            <TextInput
              aria-label={t('e16.filtres.etudiant')}
              placeholder={t('e16.filtres.etudiantAide')}
              leftSection={<Icon name="search" size={18} />}
              w={260}
              value={recherche}
              onChange={(e) => filtrer('q', e.currentTarget.value)}
            />
          </div>
        }
        empty={{
          title: t('e16.vide.titre'),
          text: t('e16.vide.texte'),
        }}
        ariaLabel={t('e16.liste.titre')}
      />

      <FenetreDetailRequete requeteId={detail.value} libelleSession={libelleSession} onClose={detail.close} />
      {creation && (
        <FenetreNouvelleRequete
          sessions={ouvertes}
          onClose={() => setCreation(false)}
          onSaved={(r) => {
            setCreation(false);
            detail.open(r.id);
          }}
        />
      )}
    </>
  );
}
