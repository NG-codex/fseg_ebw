import { useTranslation } from 'react-i18next';
import type { FicheEtudiant } from '../../api/etudiants';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import classes from './e06.module.css';
import { nomComplet, secoursAConfirmer, secoursValideEnAttente, TON_STATUT } from './libelles';

type Props = { etudiant: FicheEtudiant; inscription: FicheEtudiant['inscriptions'][number] | undefined };

/** Header card of the record (V17, v3): photo, status badges, name in serif, matricule, formation and year. */
export function EnteteFiche({ etudiant, inscription }: Props) {
  const { t } = useTranslation();
  return (
    <div className={classes.entete}>
      <div className={classes.photo}>
        <Icon name="person" size={32} />
      </div>
      <div className={classes.enteteTexte}>
        <div className={classes.enteteBadges}>
          {inscription && (
            <StatusBadge tone={TON_STATUT[inscription.statut] ?? 'neutral'}>
              {t(`e06.statuts.${inscription.statut}`)}
            </StatusBadge>
          )}
          {secoursValideEnAttente(etudiant) ? (
            <StatusBadge tone="info">{t('e06.badges.secoursValide')}</StatusBadge>
          ) : (
            secoursAConfirmer(etudiant) && <StatusBadge tone="warning">{t('e06.badges.secours')}</StatusBadge>
          )}
        </div>
        <h3 className={`fseg-titre ${classes.enteteNom}`}>{nomComplet(etudiant.identite)}</h3>
        <p className={classes.enteteSous}>
          <span className={`fseg-code ${classes.enteteMatricule}`}>{etudiant.matricule}</span>
          <span aria-hidden="true">·</span>
          <span>
            {inscription
              ? t('e06.fiche.sousTitre', { formation: inscription.formation, annee: inscription.annee })
              : t('e06.fiche.sansInscription')}
          </span>
        </p>
      </div>
    </div>
  );
}
