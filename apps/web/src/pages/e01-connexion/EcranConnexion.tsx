import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import logoFaculte from '../../assets/logo-fseg.png';
import logoUniversite from '../../assets/logo-universite.jpeg';
import { FilAnnee } from '../../components/FilAnnee';
import { Ndop } from '../../components/Ndop';
import { lireAnneeConnue } from '../../context/anneeConnue';
import { ChoixLangue } from './ChoixLangue';
import classes from './Connexion.module.css';
import { useNomsEtablissement } from './useEnTeteLocalise';

/**
 * Frame of the sign-in screens (É-01, sign-in and mandatory password change): forest green over the whole screen,
 * ndop strips on the right behind a slightly transparent card that holds the form, and on the left the faculty, the
 * academic year in large type and its thread up to today. The year is the one of the last session on this
 * workstation (no public route gives it); without it, the name of the application takes its place.
 */
export function EcranConnexion({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { universite, faculte } = useNomsEtablissement();
  const annee = useMemo(lireAnneeConnue, []);

  return (
    <div className={classes.ecran}>
      <div className={classes.motifs} aria-hidden="true">
        <Ndop />
      </div>

      <div className={classes.gauche}>
        <header className={classes.marque}>
          <span className={classes.disque}>
            <img src={logoFaculte} alt={t('e01.logoFaculte')} />
          </span>
          <span className={classes.disque}>
            <img src={logoUniversite} alt={t('e01.logoUniversite')} />
          </span>
          <div>
            <p className={classes.faculte}>{faculte}</p>
            <p className={classes.universite}>{universite}</p>
          </div>
        </header>

        <section className={classes.annee}>
          {annee ? (
            <>
              <p className={classes.anneeLabel}>{t('gabarit.anneeAcademique')}</p>
              <p className={`fseg-titre ${classes.anneeGrande}`}>{annee.libelle.replace('-', '–')}</p>
              {annee.dateDebut && annee.dateFin && (
                <div className={classes.fil}>
                  <FilAnnee
                    annee={annee.libelle}
                    dateDebut={annee.dateDebut}
                    dateFin={annee.dateFin}
                    variante="sombre"
                  />
                </div>
              )}
            </>
          ) : (
            <p className={`fseg-titre ${classes.nomApplication}`}>{t('gabarit.gestionAcademique')}</p>
          )}
        </section>

        <p className={classes.piedGauche}>{t('gabarit.nomApplication')}</p>
      </div>

      <div className={classes.droite}>
        <div className={classes.haut}>
          <ChoixLangue />
        </div>
        <div className={classes.centre}>
          <main className={classes.carte}>{children}</main>
        </div>
        <p className={classes.bas}>{t('e01.accesReserve')}</p>
      </div>
    </div>
  );
}
