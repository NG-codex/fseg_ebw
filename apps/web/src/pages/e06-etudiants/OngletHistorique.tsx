import { useTranslation } from 'react-i18next';
import type { FicheEtudiant } from '../../api/etudiants';
import { formatDate } from '../../i18n/formats';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';

/**
 * History tab: origin of the record, validation of an emergency entry and registrations. Blockings (F-69) and
 * identity corrections (F-65) are not served by the record yet.
 */
export function OngletHistorique({ etudiant }: { etudiant: FicheEtudiant }) {
  const { t } = useTranslation();
  const evenements = [
    ...etudiant.inscriptions.map((i) => ({
      cle: i.id,
      date: i.date,
      texte: t('e06.historique.inscription', { annee: i.annee }),
    })),
    ...(etudiant.secours?.valideLe
      ? [{ cle: 'secours', date: etudiant.secours.valideLe, texte: t('e06.historique.secoursValide') }]
      : []),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <PanneauOnglet titre={t('e06.historique.titre')}>
      <ol className={classes.chronologie}>
        {evenements.map((e) => (
          <li key={e.cle} className={classes.evenement}>
            <span className={classes.evenementDate}>{formatDate(e.date)}</span>
            <span>{e.texte}</span>
          </li>
        ))}
        <li className={classes.evenement}>
          <span className={classes.evenementDate}>—</span>
          <span>{t(`e06.historique.creation.${etudiant.origine}`, { matricule: etudiant.matricule, numero: '' })}</span>
        </li>
      </ol>
    </PanneauOnglet>
  );
}
