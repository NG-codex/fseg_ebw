import type { JeuReglesVue } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate } from '../../i18n/formats';
import classes from './e04.module.css';
import { libelleVersion, TONS_STATUT } from './libellesVersion';

type Props = {
  versions: JeuReglesVue[];
  anneeLibelle: string;
  selectionnee: string | undefined;
  onSelect: (id: string) => void;
  onDetail: () => void;
};

/** « Version history » card (V09): version, date, status; a click shows the version, the button opens the full history. */
export function HistoriqueVersions({ versions, anneeLibelle, selectionnee, onSelect, onDetail }: Props) {
  const { t } = useTranslation();
  return (
    <section className={classes.carte} aria-label={t('e04.historique.titre')}>
      <div className={classes.carteTitre}>
        <h2>{t('e04.historique.titre')}</h2>
      </div>
      {versions.length === 0 ? (
        <span className={classes.liste}>{t('e04.historique.aucune')}</span>
      ) : (
        <table className={classes.historique}>
          <thead>
            <tr>
              <th>{t('e04.historique.colonnes.version')}</th>
              <th>{t('e04.historique.colonnes.date')}</th>
              <th>{t('e04.historique.colonnes.statut')}</th>
            </tr>
          </thead>
          <tbody>
            {versions.map((v) => (
              <tr
                key={v.id}
                className={v.id === selectionnee ? classes.versionActive : undefined}
                aria-selected={v.id === selectionnee}
                tabIndex={0}
                onClick={() => onSelect(v.id)}
                onKeyDown={(e) => e.key === 'Enter' && onSelect(v.id)}
              >
                <td className={classes.version}>{libelleVersion(anneeLibelle, v.numero)}</td>
                <td>{formatDate(v.creeLe)}</td>
                <td>
                  <StatusBadge tone={TONS_STATUT[v.statut]}>{t(`e04.statuts.${v.statut}`)}</StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {versions.length > 0 && (
        <Button
          variant="subtle"
          size="xs"
          leftSection={<Icon name="history" size={16} />}
          onClick={onDetail}
          style={{ alignSelf: 'flex-start' }}
        >
          {t('e04.historique.detail')}
        </Button>
      )}
    </section>
  );
}
