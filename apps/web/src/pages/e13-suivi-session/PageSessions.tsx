import type { Session } from '@fseg/contrats';
import { ActionIcon, Button, Tooltip } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useSessions } from '../../api/referentiel';
import { BadgeEtatSession } from '../../components/BadgeEtatSession';
import { Icon } from '../../components/Icon';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { NouvelleSessionModal } from './NouvelleSessionModal';
import classes from './suivi.module.css';
import { useLibelleSession } from './useLibelleSession';

/** Order of the list: semester, then normal before resit. */
const ordre = (a: Session, b: Session) => a.semestre - b.semestre || a.type.localeCompare(b.type);

/** É-13 Sessions d'examen (/sessions): sessions of the year, their state, creation of a normal or resit session. */
export function PageSessions() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const navigate = useNavigate();
  const { annee, label } = useAnnee();
  const libelle = useLibelleSession();
  const nouveau = useUrlModal('nouveau');
  const [creee, setCreee] = useState<string | null>(null);
  const { data = [], isLoading } = useSessions(annee?.id);
  const sessions = useMemo(() => [...data].sort(ordre), [data]);
  const peutCreer = can('F-27', 'E') || can('F-32', 'V');
  const peutSuivre = can('F-28');

  const columns = useMemo<ColumnDef<Session, unknown>[]>(
    () => [
      {
        id: 'session',
        header: t('e13.liste.colonnes.session'),
        cell: ({ row }) => <span className={classes.session}>{libelle.court(row.original)}</span>,
      },
      { id: 'type', header: t('e13.liste.colonnes.type'), cell: ({ row }) => t(`typesSession.${row.original.type}`) },
      {
        id: 'semestre',
        header: t('e13.liste.colonnes.semestre'),
        cell: ({ row }) => t('e13.nouvelleSession.semestreN', { n: row.original.semestre }),
      },
      {
        id: 'etat',
        header: t('e13.liste.colonnes.etat'),
        cell: ({ row }) => <BadgeEtatSession etat={row.original.etat} />,
      },
      {
        id: 'liens',
        header: t('e13.liste.colonnes.actions'),
        meta: { alignRight: true, width: 140 },
        cell: ({ row: { original: s } }) => (
          <div className={classes.liens} onClick={(e) => e.stopPropagation()}>
            {(can('F-29') || can('F-30')) && (
              <Tooltip label={t('e13.liste.resultats')}>
                <ActionIcon
                  component={Link}
                  to={`/sessions/${s.id}/resultats`}
                  variant="subtle"
                  aria-label={t('e13.liste.resultats')}
                >
                  <Icon name="fact_check" size={18} />
                </ActionIcon>
              </Tooltip>
            )}
          </div>
        ),
      },
    ],
    [t, can, libelle],
  );

  return (
    <>
      <PageHeader
        title={t('e13.liste.titre')}
        breadcrumbs={[{ label: t('e13.liste.titre') }]}
        actions={
          peutCreer && (
            <Button
              leftSection={<Icon name="add" size={18} />}
              className={classes.bouton}
              onClick={() => nouveau.open()}
            >
              {t('e13.liste.nouvelle')}
            </Button>
          )
        }
      />
      <TableauListe
        ariaLabel={t('e13.liste.titre')}
        title={t('e13.liste.sousTitre', { annee: label ?? '' })}
        count={t('e13.liste.compte', { count: sessions.length })}
        columns={columns}
        data={sessions}
        getRowId={(s) => s.id}
        loading={isLoading}
        highlightedRowId={creee}
        onRowClick={peutSuivre ? (s) => navigate(`/sessions/${s.id}`) : undefined}
        empty={{
          title: label ? t('e13.liste.vide', { annee: label }) : t('commun.liste.vide'),
          text: t('e13.liste.videTexte'),
          action: peutCreer ? (
            <Button variant="default" leftSection={<Icon name="add" size={18} />} onClick={() => nouveau.open()}>
              {t('e13.liste.nouvelle')}
            </Button>
          ) : undefined,
        }}
      />
      {peutCreer && (
        <NouvelleSessionModal
          opened={nouveau.opened}
          onClose={nouveau.close}
          anneeId={annee?.id}
          sessions={sessions}
          onCreated={(s) => {
            nouveau.close();
            setCreee(s.id);
          }}
        />
      )}
    </>
  );
}
