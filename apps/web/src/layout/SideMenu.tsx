import { Menu, Tooltip, VisuallyHidden } from '@mantine/core';
import { useId, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useEntetePublic } from '../api/etablissement';
import { useDeconnexion, useMoi } from '../api/moi';
import logoFaculte from '../assets/logo-fseg.png';
import { Icon } from '../components/Icon';
import { Ndop } from '../components/Ndop';
import { useDroits } from '../droits/useDroits';
import { profilEnToutesLettres } from '../i18n/formats';
import type { MenuEntry } from './menu';
import { activeKey, sectionsMenu, visibleMenu } from './menuFilter';
import { initiales, nomCourt } from './nomUtilisateur';
import classes from './SideMenu.module.css';

/** Icon of an entry that has none, shown when the menu is folded to its icons. */
const ICONE_PAR_DEFAUT = 'radio_button_unchecked';

type Props = {
  /** Folded to its icons (narrow window): names in tooltips, sub-entries in a small menu next to their parent. */
  replie?: boolean;
  /** Folds or unfolds the menu: the button is shown only when given (narrow window). */
  onBasculer?: () => void;
};

/**
 * Side menu (v3): the forest green of the sign-in screen, folded to 248 px. Faculty at the top, entries grouped
 * under their headings (built from the rights of `GET /moi`, never from a profile, invariant 11), the active one
 * marked in gold; the account at the bottom, with sign-out in its menu. Small ndop motifs, barely visible, line
 * the green (the cloth of the sign-in screen, at half size). On a narrow window it folds to its icons (72 px): each
 * name in a tooltip, the sub-entries of an entry in a small menu that opens next to it.
 */
export function SideMenu({ replie = false, onBasculer }: Props) {
  const { t } = useTranslation();
  const navId = useId();
  const { droits } = useDroits();
  const { pathname } = useLocation();
  const { data: entete } = useEntetePublic();
  const logo = (entete && (entete.logos.centre ?? entete.logos.gauche ?? entete.logos.droit)) || logoFaculte;
  const { data: moi } = useMoi();
  // Lighter menu (DA-79): read-only screens only when `menuLecture` names them.
  const menu = visibleMenu(droits, moi?.phaseLivree ?? 1, undefined, moi?.menuLecture);
  const active = activeKey(menu, pathname);
  // The entry whose child is the current page is marked too: one can see which branch the page belongs to.
  const parent = menu.find((e) => e.children?.some((c) => c.key === active))?.key;

  const bulle = (libelle: string, element: ReactElement, key?: string) => (
    <Tooltip key={key} label={libelle} position="right" withArrow offset={10} openDelay={150} events={TOOLTIP_EVENTS}>
      {element}
    </Tooltip>
  );

  const lien = (entry: MenuEntry, sous = false) => {
    const libelle = t(`menu.${entry.key}`);
    const element = (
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
        {replie ? (
          <Icon name={entry.icon ?? ICONE_PAR_DEFAUT} size={20} />
        ) : (
          !sous && entry.icon && <Icon name={entry.icon} size={20} />
        )}
        {replie ? <VisuallyHidden>{libelle}</VisuallyHidden> : <span>{libelle}</span>}
      </Link>
    );
    return replie ? bulle(libelle, element, entry.key) : element;
  };

  // Folded menu: an entry with sub-entries opens them in a small menu next to it (keyboard: Enter, arrows, Escape).
  const groupeReplie = (entry: MenuEntry) => (
    <Menu
      key={entry.key}
      position="right-start"
      offset={10}
      width={240}
      withinPortal
      trigger="click-hover"
      openDelay={120}
      closeDelay={250}
    >
      <Menu.Target>
        <button
          type="button"
          className={[classes.lien, parent === entry.key ? classes.actif : ''].join(' ')}
          aria-label={t(`menu.${entry.key}`)}
        >
          <Icon name={entry.icon ?? ICONE_PAR_DEFAUT} size={20} />
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{t(`menu.${entry.key}`)}</Menu.Label>
        {entry.children?.map((child) => (
          <Menu.Item
            key={child.key}
            component={Link}
            to={child.path}
            aria-current={active === child.key ? 'page' : undefined}
            fw={active === child.key ? 700 : undefined}
          >
            {t(`menu.${child.key}`)}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );

  const libelleBascule = replie ? t('gabarit.menuReplie.deplier') : t('gabarit.menuReplie.replier');
  const bascule = onBasculer && (
    <button
      type="button"
      className={classes.bascule}
      onClick={onBasculer}
      aria-label={libelleBascule}
      aria-expanded={!replie}
      aria-controls={navId}
    >
      <Icon name={replie ? 'left_panel_open' : 'left_panel_close'} size={20} />
    </button>
  );

  return (
    <div className={[classes.menu, replie ? classes.replie : ''].join(' ')}>
      <div className={classes.motifs} aria-hidden="true">
        <Ndop />
      </div>
      <div className={classes.marque}>
        <span className={classes.disque}>
          <img src={logo} alt={t('gabarit.logo')} />
        </span>
        {!replie && (
          <div className={classes.marqueTexte}>
            <p className={`fseg-titre ${classes.sigle}`}>{entete?.sigleFaculte ?? t('gabarit.faculte')}</p>
            <p className={classes.sousTitre}>{t('gabarit.gestionAcademique')}</p>
          </div>
        )}
        {!replie && bascule}
      </div>
      {replie && bascule && bulle(libelleBascule, bascule)}

      <nav id={navId} aria-label={t('gabarit.navigationPrincipale')} className={classes.nav}>
        {sectionsMenu(menu).map((section, i) => (
          <div key={section.titre ?? `section-${i}`} className={classes.section}>
            {section.titre &&
              (replie ? (
                <>
                  <span className={classes.separateur} aria-hidden="true" />
                  <VisuallyHidden component="p">{t(section.titre)}</VisuallyHidden>
                </>
              ) : (
                <p className={classes.titreSection}>{t(section.titre)}</p>
              ))}
            {section.entrees.map((entry) =>
              entry.children ? (
                replie ? (
                  groupeReplie(entry)
                ) : (
                  <div key={entry.key}>
                    {lien(entry)}
                    <div className={classes.sousListe}>{entry.children.map((child) => lien(child, true))}</div>
                  </div>
                )
              ) : (
                lien(entry)
              ),
            )}
          </div>
        ))}
      </nav>

      <Compte replie={replie} />
    </div>
  );
}

/** Tooltips of the folded menu: on hover and on keyboard focus. */
const TOOLTIP_EVENTS = { hover: true, focus: true, touch: false };

/** Account at the bottom of the menu: initials, short name, profiles (initials only when folded); sign-out in its menu. */
function Compte({ replie }: { replie: boolean }) {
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
            {!replie && (
              <>
                <span className={classes.compteTexte}>
                  <span className={classes.compteNom}>{nom}</span>
                  <span className={classes.compteProfils}>
                    {moi.profils.map((p) => profilEnToutesLettres(p.code, p.libelle, p.libelleEn)).join(', ')}
                  </span>
                </span>
                <Icon name="more_horiz" size={20} />
              </>
            )}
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
