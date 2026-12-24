import type { Edition } from '@fseg/contrats';
import type { ColumnDef } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { saveFile } from '../../api/client';
import { telechargerEdition } from '../../api/editions';
import { Icon } from '../../components/Icon';
import { notifyError } from '../../components/notifications';
import { formatDate, formatTime } from '../../i18n/formats';
import classes from './Editions.module.css';
import { StatutEditionBadge } from './StatutEditionBadge';

const telecharger = (edition: Edition) =>
  telechargerEdition(edition.id)
    .then(({ blob, name = `${edition.type}.${edition.format}` }) => saveFile(blob, name))
    .catch(notifyError);

/** Columns of « Mes dernières éditions »: document, reference, parameters, status, date, download. */
export function colonnesEditions(
  t: TFunction,
  libelleParametres: (p: Record<string, unknown>) => string,
): ColumnDef<Edition, unknown>[] {
  return [
    {
      id: 'document',
      header: t('e17.recentes.colonnes.document'),
      cell: ({ row }) => <span className={classes.docName}>{row.original.libelle}</span>,
    },
    {
      id: 'reference',
      header: t('e17.recentes.colonnes.reference'),
      cell: ({ row }) => <span className={`fseg-code ${classes.nowrap}`}>{row.original.reference ?? ''}</span>,
    },
    {
      id: 'parametres',
      header: t('e17.recentes.colonnes.parametres'),
      cell: ({ row }) => <span className={classes.secondary}>{libelleParametres(row.original.parametres)}</span>,
    },
    {
      id: 'statut',
      header: t('e17.recentes.colonnes.statut'),
      cell: ({ row }) => <StatutEditionBadge edition={row.original} />,
    },
    {
      id: 'date',
      header: t('e17.recentes.colonnes.date'),
      cell: ({ row: { original: e } }) => (
        <span className={`${classes.secondary} ${classes.nowrap}`}>
          {t('e17.recentes.dateHeure', { date: formatDate(e.creeLe), heure: formatTime(new Date(e.creeLe)) })}
        </span>
      ),
    },
    {
      id: 'action',
      header: t('e17.recentes.colonnes.action'),
      meta: { alignRight: true },
      cell: ({ row: { original: e } }) =>
        e.fichierDisponible ? (
          <button type="button" className={classes.download} onClick={() => void telecharger(e)}>
            <Icon name="download" size={16} />
            {t(`e17.recentes.telecharger.${e.format}`)}
          </button>
        ) : null,
    },
  ];
}
