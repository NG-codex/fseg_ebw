import { AppShell } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { onUnauthenticated } from '../api/client';
import { notifySaisiesPerdues } from '../components/notifications';
import { ETAT_SESSION_EXPIREE, saisieEnCours } from '../components/saisieEnCours';
import classes from './AppLayout.module.css';
import { AppHeader } from './AppHeader';
import { SideMenu } from './SideMenu';
import { LARGEUR_MENU, LARGEUR_MENU_REPLIE, useMenuReplie } from './useMenuReplie';

type EtatArrivee = { depuisConnexion?: boolean } | null;

/**
 * Forgets the arrival flag, so that reloading the page does not play the motion again. Written in the history entry
 * and not through the router: a navigation here would cancel a menu click made during the motion.
 */
function oublierArrivee() {
  const entree = window.history.state as { usr?: EtatArrivee } | null;
  if (entree?.usr?.depuisConnexion) window.history.replaceState({ ...entree, usr: null }, '');
}

/**
 * Layout of signed-in screens (v3): full-height green side menu, 64 px header, content. Just after signing in, the
 * green panel of the sign-in screen folds into the side menu once (the only motion of the path; none when the
 * workstation asks for reduced motion). Below 1280 px of window width, the menu folds to its icons (the user may
 * unfold it, a choice kept on the workstation).
 */
export function AppLayout() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { pathname, search, state } = useLocation();
  const [rideau, setRideau] = useState((state as EtatArrivee)?.depuisConnexion === true);
  const { etroit, replie, basculer } = useMenuReplie();
  const largeurMenu = replie ? LARGEUR_MENU_REPLIE : LARGEUR_MENU;

  // Session expired (401): back to sign-in with a message, then to the requested page. The leave guards let this
  // redirection through (nothing can be saved without signing in again, no request is replayed); unsaved input is
  // said to be lost.
  useEffect(
    () =>
      onUnauthenticated(() => {
        if (saisieEnCours()) notifySaisiesPerdues();
        navigate(`/connexion?expiree=1&retour=${encodeURIComponent(pathname + search)}`, {
          replace: true,
          state: ETAT_SESSION_EXPIREE,
        });
      }),
    [navigate, pathname, search],
  );

  // The page keeps the content at least as wide as beside the unfolded menu at 1366 px (styles/global.css).
  useEffect(() => {
    const racine = document.documentElement;
    racine.style.setProperty('--fseg-largeur-menu', `${largeurMenu}px`);
    return () => {
      racine.style.removeProperty('--fseg-largeur-menu');
    };
  }, [largeurMenu]);

  return (
    <>
      <a className={classes.evitement} href="#contenu">
        {t('commun.allerAuContenu')}
      </a>
      {rideau && (
        <div
          className={classes.rideau}
          aria-hidden="true"
          onAnimationEnd={() => {
            setRideau(false);
            oublierArrivee();
          }}
        />
      )}
      <AppShell layout="alt" navbar={{ width: largeurMenu, breakpoint: 0 }} header={{ height: 64 }} padding={0}>
        <AppShell.Navbar withBorder={false}>
          <SideMenu replie={replie} onBasculer={etroit ? basculer : undefined} />
        </AppShell.Navbar>
        <AppShell.Header withBorder={false}>
          <AppHeader />
        </AppShell.Header>
        <AppShell.Main>
          <div id="contenu" tabIndex={-1} className={classes.contenu}>
            <Outlet />
          </div>
        </AppShell.Main>
      </AppShell>
    </>
  );
}
