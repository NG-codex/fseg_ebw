import { useTranslation } from 'react-i18next';
import type { FicheEtudiant } from '../../api/etudiants';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import classes from './e06.module.css';
import { nomComplet, secoursAConfirmer, TON_STATUT } from './libelles';

type Props = { etudiant: FicheEtudiant; inscription: FicheEtudiant['inscriptions'][number] | undefined };

/** Header card of the record (V17): photo, "NAME – MATRICULE", status badges, formation and year. */
export function EnteteFiche({ etudiant, inscription }: Props) {
  const { t } = useTranslation();
  return (
    <div className={classes.entete}>
      <div className={classes.enteteGauche}>
        <div className={classes.photo}>
          <Icon name="person" size={32} />
        </div>
        <div>
          <div className={classes.enteteTitre}>
            <h3 className={classes.enteteNom}>
              {t('e06.fiche.nomMatricule', { nom: nomComplet(etudiant.identite), matricule: etudiant.matricule })}
            </h3>
            {inscription && (
              <StatusBadge tone={TON_STATUT[inscription.statut] ?? 'neutral'}>
                {t(`e06.statuts.${inscription.statut}`)}
              </StatusBadge>
            )}
            {secoursAConfirmer(etudiant) && <StatusBadge tone="warning">{t('e06.badges.secours')}</StatusBadge>}
          </div>
          <p className={classes.enteteSous}>
            {inscription
              ? t('e06.fiche.sousTitre', { formation: inscription.formation, annee: inscription.annee })
              : t('e06.fiche.sansInscription')}
          </p>
        </div>
      </div>
    </div>
  );
}
