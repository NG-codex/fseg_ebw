import type { SessionTableau } from '@fseg/contrats';
import { Button, Group, Progress } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { BadgeEtatSession } from '../../components/BadgeEtatSession';
import { TableauListe } from '../../components/TableauListe';
import { hasAnyRight } from '../../droits/droits';
import { useDroits } from '../../droits/useDroits';
import { formatPercent } from '../../i18n/formats';
import classes from './TableauDeBord.module.css';

/** Functions that open the session follow-up (É-13, routes). */
const FONCTIONS_SUIVI = ['F-27', 'F-28', 'F-31', 'F-32'] as const;
const TERMINEES = new Set(['PUBLIEE', 'VERROUILLEE']);

type Props = {
  sessions: SessionTableau[];
  titre: string;
  actions?: ReactNode;
};

/** "Sessions of the year" table (V03): semester, type, state, progress; link to É-13 for accounts that may open it. */
export function TableauSessions({ sessions, titre, actions }: Props) {
  const { t } = useTranslation();
  const { droits } = useDroits();
  const navigate = useNavigate();
  const peutOuvrir = hasAnyRight(droits, FONCTIONS_SUIVI);

  const columns = useMemo<ColumnDef<SessionTableau, unknown>[]>(() => {
    const cols: ColumnDef<SessionTableau, unknown>[] = [
      {
        id: 'semestre',
        header: t('e02.sessions.colonnes.semestre'),
        accessorFn: (s) => s.semestre,
        cell: ({ row }) => (
          <span className={classes.semestre}>{t('e02.sessions.semestre', { numero: row.original.semestre })}</span>
        ),
      },
      { id: 'type', header: t('e02.sessions.colonnes.type'), accessorFn: (s) => t(`typesSession.${s.type}`) },
      {
        id: 'etat',
        header: t('e02.sessions.colonnes.etat'),
        accessorFn: (s) => s.etat,
        cell: ({ row }) => <BadgeEtatSession etat={row.original.etat} />,
      },
      {
        id: 'progression',
        header: t('e02.sessions.colonnes.progression'),
        accessorFn: (s) => s.progression,
        cell: ({ row }) => {
          const s = row.original;
          return (
            <Group gap="sm" wrap="nowrap">
              <Progress
                value={s.progression}
                color="forest"
                size="sm"
                w={160}
                aria-label={t('e02.sessions.progressionDe', {
                  semestre: t('e02.sessions.semestre', { numero: s.semestre }),
                  type: t(`typesSession.${s.type}`),
                })}
              />
              <span className={classes.pourcentage}>{formatPercent(s.progression)}</span>
            </Group>
          );
        },
      },
    ];
    if (peutOuvrir) {
      cols.push({
        id: 'action',
        header: t('e02.sessions.colonnes.action'),
        enableSorting: false,
        meta: { alignRight: true },
        cell: ({ row }) => {
          const terminee = TERMINEES.has(row.original.etat);
          return (
            <Button variant="default" onClick={() => navigate(`/sessions/${row.original.id}`)}>
              {terminee ? t('commun.actions.consulter') : t('e02.ouvrir')}
            </Button>
          );
        },
      });
    }
    return cols;
  }, [t, peutOuvrir, navigate]);

  return (
    <section aria-labelledby="e02-sessions" className={classes.section}>
      <div className={classes.enteteSection}>
        <h2 id="e02-sessions" className={classes.titreSection}>
          {titre}
        </h2>
        {actions && <Group gap="sm">{actions}</Group>}
      </div>
      <TableauListe
        columns={columns}
        data={sessions}
        getRowId={(s) => s.id}
        ariaLabel={titre}
        empty={{ title: t('e02.sessions.aucune'), text: t('e02.sessions.aucuneTexte') }}
      />
    </section>
  );
}
