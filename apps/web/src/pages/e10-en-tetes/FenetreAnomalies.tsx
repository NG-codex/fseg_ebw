import type { CopieDetaillee, EtudiantSansEnTete } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/EmptyState';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Loading } from '../../components/Loading';
import { StatusBadge } from '../../components/StatusBadge';
import classes from './PageEnTetes.module.css';
import type { TypeAnomalie } from './PanneauAnomalies';

type Props = {
  type: TypeAnomalie | null;
  /** Numbers of the lists, as on their buttons. */
  nombres: Record<TypeAnomalie, number>;
  /** Correspondence of the épreuve (control right), loaded when one of its two lists opens. */
  copies: CopieDetaillee[] | undefined;
  /** Expected students without a header (F-20), loaded when that list opens: never an anonymity number. */
  etudiants: EtudiantSansEnTete[] | undefined;
  error: unknown;
  onClose: () => void;
  /** Link of an unlinked header to a student (F-20 V); absent: no action. */
  onRattacher?: (copie: CopieDetaillee) => void;
};

/**
 * Lists behind the anomaly buttons: expected students without a header (header rights), and for the control right
 * the copies of students who composed without authorisation and the unlinked headers with the matricule as typed.
 */
export function FenetreAnomalies({ type, nombres, copies, etudiants, error, onClose, onRattacher }: Props) {
  const { t } = useTranslation();
  const valides = (copies ?? []).filter((c) => !c.annulee);
  const liste =
    type === 'nonRattaches'
      ? valides.filter((c) => c.rattachement === 'MATRICULE_INCONNU')
      : valides.filter((c) => c.composeSansAutorisation);
  const vide = <EmptyState icon="check_circle" title={t('e10.anomalies.aucune')} />;

  const sansEnTete = () => {
    if (!etudiants) return error ? null : <Loading />;
    if (etudiants.length === 0) return vide;
    return (
      <table className={classes.table}>
        <thead>
          <tr>
            <th>{t('e10.colonnes.matricule')}</th>
            <th>{t('e10.colonnes.nom')}</th>
            <th>{t('e10.colonnes.formation')}</th>
            <th>{t('e10.colonnes.autorisation')}</th>
          </tr>
        </thead>
        <tbody>
          {etudiants.map((e) => (
            <tr key={e.inscriptionId}>
              <td className="fseg-code">{e.matricule}</td>
              <td>
                <strong>{e.noms}</strong> {e.prenoms}
              </td>
              <td>{e.formation}</td>
              <td>
                <StatusBadge tone={e.autorise ? 'success' : 'warning'}>
                  {t(e.autorise ? 'e10.saisie.autorise' : 'e10.saisie.nonAutorise')}
                </StatusBadge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  const contenu = () => {
    if (type === 'sansEnTete') return sansEnTete();
    if (!copies) return error ? null : <Loading />;
    if (liste.length === 0) return vide;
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
      title={type ? t(`e10.anomalies.${type}`, { n: nombres[type] }) : ''}
      error={error}
    >
      {type && <p className={classes.aide}>{t(`e10.anomalies.aide.${type}`)}</p>}
      {contenu()}
    </FenetreDetail>
  );
}
