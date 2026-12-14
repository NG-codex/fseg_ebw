import { Trans, useTranslation } from 'react-i18next';
import classes from './Connexion.module.css';
import { useNomsEtablissement } from './useEnTeteLocalise';

/** Translation entry of the application name (with its bold words and line breaks). */
const TITRE_APPLICATION = 'e01.titreApplication';

/**
 * Left side of the sign-in screen (V01): university and faculty under a green rule, name of the application with
 * its key words in bold, gold and green rule, motto.
 */
export function PanneauInstitution() {
  const { t } = useTranslation();
  const { universite, faculte, sigle } = useNomsEtablissement();
  return (
    <>
      <header className={classes.marque}>
        <p className={classes.universite}>{universite}</p>
        <p className={classes.faculte}>{t('e01.faculteSigle', { faculte, sigle })}</p>
      </header>
      <section className={classes.accroche}>
        <h1 className={classes.titreApplication}>
          <Trans
            i18nKey={TITRE_APPLICATION}
            values={{ sigle }}
            components={{ b: <strong />, sigle: <strong className={classes.sigle} /> }}
          />
        </h1>
        <div className={classes.filet} aria-hidden="true" />
        <p className={classes.devise}>{t('e01.devise')}</p>
      </section>
    </>
  );
}
