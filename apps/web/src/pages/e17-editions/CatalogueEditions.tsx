import type { EntreeCatalogue } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/EmptyState';
import { Loading } from '../../components/Loading';
import classes from './Editions.module.css';

/** Groups of the catalogue in the order of the mockup V35: reports first, then lists. */
const GROUPES: EntreeCatalogue['groupe'][] = ['PV', 'LISTES'];

type Props = {
  documents: EntreeCatalogue[] | undefined;
  loading: boolean;
  selected: string | null;
  onSelect: (type: string) => void;
};

/** Left column of É-17: documents the account may produce (served already filtered by rights), by group. */
export function CatalogueEditions({ documents, loading, selected, onSelect }: Props) {
  const { t } = useTranslation();
  const groupes = GROUPES.map((g) => ({
    groupe: g,
    documents: (documents ?? []).filter((d) => d.groupe === g),
  })).filter((g) => g.documents.length > 0);
  return (
    <section className={classes.card} aria-labelledby="e17-catalogue">
      <div className={classes.cardHeader}>
        <h2 id="e17-catalogue" className={classes.cardTitle}>
          {t('e17.catalogue.titre')}
        </h2>
      </div>
      {loading ? (
        <Loading />
      ) : documents && groupes.length === 0 ? (
        <EmptyState icon="print_disabled" title={t('e17.catalogue.vide')} />
      ) : (
        <nav className={classes.catalogue} aria-label={t('e17.catalogue.titre')}>
          {groupes.map((g) => (
            <div key={g.groupe} className={classes.groupe} role="group" aria-labelledby={`e17-groupe-${g.groupe}`}>
              <p id={`e17-groupe-${g.groupe}`} className={classes.groupeTitre}>
                {t(`editions.groupes.${g.groupe}`)}
              </p>
              {g.documents.map((d) => (
                <button
                  key={d.type}
                  type="button"
                  className={`${classes.item} ${selected === d.type ? classes.itemActive : ''}`}
                  aria-current={selected === d.type ? 'true' : undefined}
                  title={d.libelle}
                  onClick={() => onSelect(d.type)}
                >
                  {d.libelle}
                </button>
              ))}
            </div>
          ))}
        </nav>
      )}
    </section>
  );
}
