import { Menu } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useEntetePublic } from '../api/etablissement';
import { useDeconnexion, useMoi } from '../api/moi';
import logoFaculte from '../assets/logo-fseg.png';
import { Icon } from '../components/Icon';
import { Ndop } from '../components/Ndop';
import { useDroits } from '../droits/useDroits';
import { localized } from '../i18n/formats';
import type { MenuEntry } from './menu';
import { activeKey, sectionsMenu, visibleMenu } from './menuFilter';
import { initiales, nomCourt } from './nomUtilisateur';
import classes from './SideMenu.module.css';

/**
 * Side menu (v3): the forest green of the sign-in screen, folded to 248 px. Faculty at the top, entries grouped
 * under their headings (built from the rights of `GET /moi`, never from a profile, invariant 11), the active one
 * marked in gold; the account at the bottom, with sign-out in its menu. Small ndop motifs, barely visible, line
 * the green (the cloth of the sign-in screen, at half size).
 */
export function SideMenu() {
  const { t } = useTranslation();
  const { droits } = useDroits();
  const { pathname } = useLocation();
  const { data: entete } = useEntetePublic();
  const logo = (entete && (entete.logos.centre ?? entete.logos.gauche ?? entete.logos.droit)) || logoFaculte;
  const { data: moi } = useMoi();
  const menu = visibleMenu(droits, moi?.phaseLivree ?? 1);
  const active = activeKey(menu, pathname);
  // The entry whose child is the current page is marked too: one can see which branch the page belongs to.
  const parent = menu.find((e) => e.children?.some((c) => c.key === active))?.key;

  const lien = (entry: MenuEntry, sous = false) => (
    <Link
      key={entry.key}
      to={entry.path}
      aria-current={active === entry.key ? 'page' : undefined}
      className={[
        sous ? classes.sousLien : classes.lien,
        active === entry.key ? classes.actif : '',
        parent === entry.key ? classes.parentActif : '',
      ].join(' ')}
    >
      {!sous && entry.icon && <Icon name={entry.icon} size={20} />}
      <span>{t(`menu.${entry.key}`)}</span>
    </Link>
  );

  return (
    <div className={classes.menu}>
      <div className={classes.motifs} aria-hidden="true">
        <Ndop />
      </div>
      <div className={classes.marque}>
        <span className={classes.disque}>
          <img src={logo} alt={t('gabarit.logo')} />
        </span>
        <div className={classes.marqueTexte}>
          <p className={`fseg-titre ${classes.sigle}`}>{entete?.sigleFaculte ?? t('gabarit.faculte')}</p>
          <p className={classes.sousTitre}>{t('gabarit.gestionAcademique')}</p>
        </div>
      </div>

      <nav aria-label={t('gabarit.navigationPrincipale')} className={classes.nav}>
        {sectionsMenu(menu).map((section, i) => (
          <div key={section.titre ?? `section-${i}`} className={classes.section}>
            {section.titre && <p className={classes.titreSection}>{t(section.titre)}</p>}
            {section.entrees.map((entry) =>
              entry.children ? (
                <div key={entry.key}>
                  {lien(entry)}
                  <div className={classes.sousListe}>{entry.children.map((child) => lien(child, true))}</div>
                </div>
              ) : (
                lien(entry)
              ),
            )}
          </div>
        ))}
      </nav>

      <Compte />
    </div>
  );
}

/** Account at the bottom of the menu: initials, short name, profiles; sign-out in its menu. */
function Compte() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: moi } = useMoi();
  const deconnexion = useDeconnexion();
  if (!moi) return null;
  const nom = nomCourt(moi);
  return (
    <div className={classes.compte}>
      <Menu position="top-start" width={232} offset={6}>
        <Menu.Target>
          <button type="button" className={classes.compteBouton} aria-label={t('gabarit.menuCompte', { nom })}>
            <span className={classes.initiales} aria-hidden="true">
              {initiales(moi)}
            </span>
            <span className={classes.compteTexte}>
              <span className={classes.compteNom}>{nom}</span>
              <span className={classes.compteProfils}>
                {moi.profils.map((p) => localized(p.libelle, p.libelleEn)).join(', ')}
              </span>
            </span>
            <Icon name="more_horiz" size={20} />
          </button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<Icon name="logout" size={18} />}
            onClick={() => deconnexion.mutate(undefined, { onSettled: () => navigate('/connexion?deconnecte=1') })}
          >
            {t('gabarit.seDeconnecter')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
  );
}
