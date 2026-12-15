import { AppShell } from '@mantine/core';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { onUnauthenticated } from '../api/client';
import classes from './AppLayout.module.css';
import { AppHeader } from './AppHeader';
import { SideMenu } from './SideMenu';

/** Width of the side menu: the green panel of the sign-in screen, folded. */
const LARGEUR_MENU = 248;

/**
 * Layout of signed-in screens (v3): full-height green side menu, 64 px header, content. Just after signing in, the
 * green panel of the sign-in screen folds into the side menu once (the only motion of the path; none when the
 * workstation asks for reduced motion).
 */
export function AppLayout() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { pathname, search, state } = useLocation();
  const depuisConnexion = (state as { depuisConnexion?: boolean } | null)?.depuisConnexion === true;

  // Session expired (401): back to sign-in with a message, then to the requested page.
  useEffect(
    () =>
      onUnauthenticated(() =>
        navigate(`/connexion?expiree=1&retour=${encodeURIComponent(pathname + search)}`, { replace: true }),
      ),
    [navigate, pathname, search],
  );

  return (
    <>
      <a className={classes.evitement} href="#contenu">
        {t('commun.allerAuContenu')}
      </a>
      {depuisConnexion && (
        <div
          className={classes.rideau}
          aria-hidden="true"
          // Forgets the flag, so that reloading the page does not play the motion again.
          onAnimationEnd={() => navigate(pathname + search, { replace: true, state: null })}
        />
      )}
      <AppShell layout="alt" navbar={{ width: LARGEUR_MENU, breakpoint: 0 }} header={{ height: 64 }} padding={0}>
        <AppShell.Navbar withBorder={false}>
          <SideMenu />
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
