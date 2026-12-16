import type { CopieDetaillee, Epreuve } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/EmptyState';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Loading } from '../../components/Loading';
import { anomaliesEpreuve } from './controlesEnTete';
import classes from './PageEnTetes.module.css';

type Props = {
  epreuve: Epreuve;
  type: 'sansAutorisation' | 'nonRattaches' | null;
  /** Correspondence of the épreuve (control right), loaded when the list opens. */
  copies: CopieDetaillee[] | undefined;
  error: unknown;
  onClose: () => void;
  /** Link of an unlinked header to a student (F-20 V); absent: no action. */
  onRattacher?: (copie: CopieDetaillee) => void;
};

/**
 * Lists behind the anomaly buttons (control right): copies of students who composed without authorisation,
 * unlinked headers with the matricule as typed.
 */
export function FenetreAnomalies({ epreuve, type, copies, error, onClose, onRattacher }: Props) {
  const { t } = useTranslation();
  const valides = (copies ?? []).filter((c) => !c.annulee);
  const liste =
    type === 'nonRattaches'
      ? valides.filter((c) => c.rattachement === 'MATRICULE_INCONNU')
      : valides.filter((c) => c.composeSansAutorisation);

  const contenu = () => {
    if (!copies) return <Loading />;
    if (liste.length === 0) return <EmptyState icon="check_circle" title={t('e10.anomalies.aucune')} />;
    return (
      <table className={classes.table}>
        <thead>
          <tr>
            <th>{t('e10.colonnes.anonymat')}</th>
            <th>{t(type === 'nonRattaches' ? 'e10.colonnes.matriculeSaisi' : 'e10.colonnes.matricule')}</th>
            {type === 'sansAutorisation' && <th>{t('e10.colonnes.nom')}</th>}
            {type === 'sansAutorisation' && <th>{t('e10.colonnes.formation')}</th>}
            {type === 'nonRattaches' && onRattacher && <th>{t('e10.colonnes.action')}</th>}
          </tr>
        </thead>
        <tbody>
          {liste.map((c) => (
            <tr key={c.id}>
              <td className={`fseg-code ${classes.numero}`}>{c.numeroAnonymat}</td>
              <td className="fseg-code">{type === 'nonRattaches' ? c.matriculeSaisi : c.matricule}</td>
              {type === 'sansAutorisation' && (
                <td>
                  <strong>{c.noms}</strong> {c.prenoms}
                </td>
              )}
              {type === 'sansAutorisation' && <td>{c.formation}</td>}
              {type === 'nonRattaches' && onRattacher && (
                <td>
                  <Button size="xs" variant="outline" onClick={() => onRattacher(c)}>
                    {t('e10.rattachement.bouton')}
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <FenetreDetail
      opened={type !== null}
      onClose={onClose}
      title={type ? t(`e10.anomalies.${type}`, { n: anomaliesEpreuve(epreuve)[type] }) : ''}
      error={error}
    >
      {type && <p className={classes.aide}>{t(`e10.anomalies.aide.${type}`)}</p>}
      {contenu()}
    </FenetreDetail>
  );
}
