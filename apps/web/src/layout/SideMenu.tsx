import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { useEntetePublic } from '../api/etablissement';
import { useMoi } from '../api/moi';
import { Icon } from '../components/Icon';
import { useDroits } from '../droits/useDroits';
import { localized } from '../i18n/formats';
import { activeKey, visibleMenu } from './menuFilter';
import classes from './SideMenu.module.css';

/** Common side menu (mockup V00), built from the rights returned by `GET /moi`. */
export function SideMenu() {
  const { t } = useTranslation();
  const { droits } = useDroits();
  const { pathname } = useLocation();
  const { data: entete } = useEntetePublic();
  const logo = entete ? (entete.logos.centre ?? entete.logos.gauche ?? entete.logos.droit) : null;
  const { data: moi } = useMoi();
  const menu = visibleMenu(droits, moi?.phaseLivree ?? 1);
  const active = activeKey(menu, pathname);

  return (
    <div className={classes.menu}>
      <div className={classes.brand}>
        {/* Logo read from the institution settings (É-21), on a white round badge. */}
        {logo ? (
          <img src={logo} alt={t('gabarit.logo')} className={classes.logo} />
        ) : (
          <span className={classes.logoPlaceholder} aria-hidden="true" />
        )}
        <div style={{ minWidth: 0 }}>
          <p className={classes.acronym}>{entete?.sigleFaculte ?? t('gabarit.faculte')}</p>
          <p className={classes.university}>
            {entete ? localized(entete.nomUniversiteFr, entete.nomUniversiteEn) : t('gabarit.universite')}
          </p>
        </div>
      </div>

      <nav aria-label={t('gabarit.navigationPrincipale')} className={classes.nav}>
        {menu.map((entry) => {
          const link = (
            <Link
              key={entry.key}
              to={entry.path}
              aria-current={active === entry.key ? 'page' : undefined}
              className={`${classes.link} ${active === entry.key ? classes.active : ''}`}
            >
              {entry.icon && <Icon name={entry.icon} size={16} />}
              <span>{t(`menu.${entry.key}`)}</span>
            </Link>
          );
          if (!entry.children) return link;
          return (
            <div key={entry.key} className={classes.group}>
              {link}
              <div className={classes.subList}>
                {entry.children.map((child) => (
                  <Link
                    key={child.key}
                    to={child.path}
                    aria-current={active === child.key ? 'page' : undefined}
                    className={`${classes.subLink} ${active === child.key ? classes.subActive : ''}`}
                  >
                    {t(`menu.${child.key}`)}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <p className={classes.footer}>{t('gabarit.pied')}</p>
    </div>
  );
}
