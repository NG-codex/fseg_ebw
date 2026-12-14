import { AppShell } from '@mantine/core';
import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { onUnauthenticated } from '../api/client';
import { AppHeader } from './AppHeader';
import { SideMenu } from './SideMenu';

/** Layout of signed-in screens: full-height 240 px side menu, 64 px header, content. */
export function AppLayout() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  // Session expired (401): back to sign-in with a message, then to the requested page.
  useEffect(
    () =>
      onUnauthenticated(() =>
        navigate(`/connexion?expiree=1&retour=${encodeURIComponent(pathname + search)}`, { replace: true }),
      ),
    [navigate, pathname, search],
  );

  return (
    <AppShell layout="alt" navbar={{ width: 240, breakpoint: 0 }} header={{ height: 64 }} padding={0}>
      <AppShell.Navbar withBorder={false}>
        <SideMenu />
      </AppShell.Navbar>
      <AppShell.Header withBorder={false}>
        <AppHeader />
      </AppShell.Header>
      <AppShell.Main>
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Outlet />
        </div>
      </AppShell.Main>
    </AppShell>
  );
}
