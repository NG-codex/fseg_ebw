import { useTranslation } from 'react-i18next';
import logoFaculte from '../../assets/logo-fseg.png';
import logoUniversite from '../../assets/logo-universite.jpeg';
import classes from './Connexion.module.css';

/** Faculty and university logos above the sign-in card (V01), separated by a gold rule; files of the application. */
export function LogosEtablissement() {
  const { t } = useTranslation();
  return (
    <div className={classes.logos}>
      <img src={logoFaculte} alt={t('e01.logoFaculte')} className={classes.logoFaculte} />
      <span className={classes.separateurLogos} aria-hidden="true" />
      <img src={logoUniversite} alt={t('e01.logoUniversite')} className={classes.logoUniversite} />
    </div>
  );
}
