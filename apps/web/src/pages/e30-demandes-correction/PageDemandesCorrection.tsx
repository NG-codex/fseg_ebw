import type { DemandeCorrection, ObjetDemandeCorrection } from '@fseg/contrats';
import { Button, Menu, Select, Switch } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDemandesCorrection } from '../../api/demandesCorrection';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { useDroits } from '../../droits/useDroits';
import { formatDate } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import classes from './DemandesCorrection.module.css';
import { FenetreDemandeCorrection } from './FenetreDemandeCorrection';
import { FenetreDetailDemande } from './FenetreDetailDemande';
import { estObjet, estStatut, OBJETS, STATUTS, texteCible, texteValeurs, TONS_STATUT } from './valeursDemande';

/**
 * Where each object is filed from: the exam and TD data from their entry screen (the épreuve, the copy or the
 * student are known there), the maquette and the institution right here (free text, F-77 E). An entry of the menu
 * is offered only to an account that can open its screen; the server decides on the request itself (403).
 */
const SAISIES: { objet: ObjetDemandeCorrection; chemin: string; fonctions: string[] }[] = [
  { objet: 'EN_TETE', chemin: '/evaluations/en-tetes', fonctions: ['F-20', 'F-25'] },
  { objet: 'NOTE_EXAMEN', chemin: '/evaluations/notes', fonctions: ['F-23', 'F-25'] },
  { objet: 'NOTE_TD', chemin: '/evaluations/td', fonctions: ['F-16', 'F-25'] },
];

/**
 * É-30 - Correction requests (RG-57): the account's requests and those it may handle, filtered by status, object
 * and "my requests" (address `?statut=EN_ATTENTE`, as the dashboard card opens it). A row opens the detail and its
 * actions. No identity is shown for an exam mark: the copy is named by its anonymity number (invariant 3).
 */
export function PageDemandesCorrection() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const detail = useUrlModal('demande');
  const [creation, setCreation] = useState<'MAQUETTE' | 'ETABLISSEMENT' | null>(null);
  const statut = params.get('statut');
  const objet = params.get('objet');
  const filtres = {
    statut: estStatut(statut) ? statut : undefined,
    objet: estObjet(objet) ? objet : undefined,
    epreuve: params.get('epreuve') ?? undefined,
    matiere: params.get('matiere') ?? undefined,
    mien: params.get('mien') === 'true',
  };
  const query = useDemandesCorrection(filtres);
  const demandes = useMemo(() => query.data ?? [], [query.data]);
  const enAttente = demandes.filter((d) => d.statut === 'EN_ATTENTE').length;

  const filtrer = (nom: string, valeur: string | null) =>
    setParams((actuels) => {
      const suivants = new URLSearchParams(actuels);
      if (valeur) suivants.set(nom, valeur);
      else suivants.delete(nom);
      return suivants;
    });

  const saisies = SAISIES.filter((s) => s.fonctions.some((f) => can(f)));
  const references: ('MAQUETTE' | 'ETABLISSEMENT')[] = can('F-77', 'E') ? ['MAQUETTE', 'ETABLISSEMENT'] : [];

  const columns = useMemo<ColumnDef<DemandeCorrection, unknown>[]>(
    () => [
      {
        id: 'numero',
        header: t('e30.colonnes.numero'),
        accessorFn: (d) => d.numero,
        cell: ({ row: { original: d } }) => <span className="fseg-code">{d.numero}</span>,
      },
      {
        id: 'date',
        header: t('e30.colonnes.date'),
        accessorFn: (d) => d.demandeLe,
        cell: (c) => formatDate(c.row.original.demandeLe),
      },
      {
        id: 'objet',
        header: t('e30.colonnes.objet'),
        accessorFn: (d) => d.objet,
        cell: ({ row: { original: d } }) => (
          <span className={classes.objet}>
            <span>{t(`e30.objetsCourts.${d.objet}`)}</span>
            <span className={classes.secondaire}>{texteCible(d, t)}</span>
          </span>
        ),
      },
      {
        id: 'valeurs',
        header: t('e30.colonnes.valeurs'),
        enableSorting: false,
        cell: ({ row: { original: d } }) => (
          <span className={classes.objet}>
            <span className={classes.secondaire}>{texteValeurs(d.valeurActuelle, t)}</span>
            <span className={classes.apres}>
              <Icon name="arrow_forward" size={14} /> {texteValeurs(d.valeurProposee, t)}
            </span>
          </span>
        ),
      },
      { id: 'demandePar', header: t('e30.colonnes.demandePar'), accessorFn: (d) => d.demandePar ?? '—' },
      {
        id: 'statut',
        header: t('e30.colonnes.statut'),
        accessorFn: (d) => d.statut,
        cell: ({ row: { original: d } }) => (
          <span className={classes.badges}>
            <StatusBadge tone={TONS_STATUT[d.statut]}>{t(`demandesCorrection.statuts.${d.statut}`)}</StatusBadge>
            {d.recalculRequis && <StatusBadge tone="warning">{t('e30.liste.recalcul')}</StatusBadge>}
          </span>
        ),
      },
    ],
    [t],
  );

  return (
    <>
      <PageHeader
        title={t('e30.titre')}
        subtitle={query.data ? t('e30.sousTitre', { count: demandes.length, enAttente }) : t('e30.sousTitreAttente')}
        actions={
          (saisies.length > 0 || references.length > 0) && (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <Button leftSection={<Icon name="rate_review" size={18} />}>
                  {t('demandesCorrection.actions.deposer')}
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                {references.map((o) => (
                  <Menu.Item key={o} onClick={() => setCreation(o)}>
                    {t(`demandesCorrection.objets.${o}`)}
                  </Menu.Item>
                ))}
                {saisies.length > 0 && references.length > 0 && <Menu.Divider />}
                {saisies.length > 0 && <Menu.Label>{t('e30.creation.depuisSaisie')}</Menu.Label>}
                {saisies.map((s) => (
                  <Menu.Item
                    key={s.objet}
                    onClick={() => navigate(s.chemin)}
                    rightSection={<Icon name="arrow_forward" size={16} />}
                  >
                    {t(`demandesCorrection.objets.${s.objet}`)}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
          )
        }
      />

      <TableauListe
        columns={columns}
        data={demandes}
        getRowId={(d) => d.id}
        title={t('e30.liste.titre')}
        count={t('e30.liste.compte', { count: demandes.length })}
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        onRowClick={(d) => detail.open(d.id)}
        selectedRowId={detail.value}
        filters={
          <div className={classes.filtres}>
            <Select
              aria-label={t('e30.filtres.statut')}
              placeholder={t('e30.filtres.tousStatuts')}
              clearable
              w={200}
              data={STATUTS.map((s) => ({ value: s, label: t(`demandesCorrection.statuts.${s}`) }))}
              value={filtres.statut ?? null}
              onChange={(v) => filtrer('statut', v)}
            />
            <Select
              aria-label={t('e30.filtres.objet')}
              placeholder={t('e30.filtres.tousObjets')}
              clearable
              w={240}
              data={OBJETS.map((o) => ({ value: o, label: t(`e30.objetsCourts.${o}`) }))}
              value={filtres.objet ?? null}
              onChange={(v) => filtrer('objet', v)}
            />
            <Switch
              label={t('e30.filtres.mien')}
              checked={filtres.mien}
              onChange={(e) => filtrer('mien', e.currentTarget.checked ? 'true' : null)}
            />
          </div>
        }
        // Anonymity separation (RG-39): requests on an exam whose correspondence this account saw are not listed before
        // the lifting; say so instead of a bare « Aucune demande » (test report 6.26-a).
        empty={{
          title: t('e30.vide.titre'),
          text: can('F-25', 'V') ? t('e30.vide.texteSeparation') : t('e30.vide.texte'),
        }}
        ariaLabel={t('e30.liste.titre')}
      />

      <FenetreDetailDemande demandeId={detail.value} onClose={detail.close} />
      {creation && (
        <FenetreDemandeCorrection opened onClose={() => setCreation(null)} contextes={[{ objet: creation }]} />
      )}
    </>
  );
}
