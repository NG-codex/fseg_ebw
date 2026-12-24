import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api/client';
import { GardeSortie } from '../components/GardeSortie';
import { AnneeProvider } from '../context/AnneeProvider';
import { mockApi, testMoi } from '../test/render';
import { cssVariablesResolver, theme } from '../theme';
import { AppLayout } from './AppLayout';
import { CLE_MENU_REPLIE } from './useMenuReplie';

const CHARGER = 'Charger';
const CONNEXION = 'Connexion';
const DROITS = { 'F-07': ['L'], 'F-08': ['L'], 'F-16': ['E'], 'F-20': ['E'], 'F-57': ['L'] } as const;

/** Page of the test: input not saved yet, and a button whose request finds the session expired (401). */
function PageSaisie() {
  return (
    <>
      <GardeSortie actif />
      <button type="button" onClick={() => void api.get('/expiree').catch(() => {})}>
        {CHARGER}
      </button>
    </>
  );
}

function rendre(state: unknown = null) {
  mockApi({
    'GET /moi': testMoi(DROITS as never),
    'GET /expiree': { __status: 401, code: 'NON_AUTHENTIFIE', message: 'Session expirée.' },
  });
  const router = createMemoryRouter(
    [
      { path: '/', element: <AppLayout />, children: [{ path: 'evaluations/td', element: <PageSaisie /> }] },
      { path: '/connexion', element: <p>{CONNEXION}</p> },
    ],
    { initialEntries: [{ pathname: '/evaluations/td', state }] },
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver}>
      <Notifications />
      <QueryClientProvider client={queryClient}>
        <AnneeProvider>
          <RouterProvider router={router} />
        </AnneeProvider>
      </QueryClientProvider>
    </MantineProvider>,
  );
  return router;
}

/** Window narrower than 1280 px (jsdom answers no media query by itself). */
function fenetreEtroite() {
  const matchMedia = window.matchMedia;
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
    ...matchMedia(query),
    matches: query.includes('max-width: 1279'),
  }));
}

afterEach(() => localStorage.removeItem(CLE_MENU_REPLIE));

// The whole layout (menu, header, queries) is rendered: slower than a component alone when the suite runs in parallel.
vi.setConfig({ testTimeout: 30_000 });

describe('AppLayout: arrival after signing in', () => {
  it('ends the motion without a navigation, which would cancel a menu click made meanwhile', async () => {
    const router = rendre({ depuisConnexion: true });
    await screen.findByRole('button', { name: 'Charger' });
    const rideau = document.querySelector('[class*="rideau"]')!;
    const naviguer = vi.spyOn(router, 'navigate');
    fireEvent.animationEnd(rideau);
    expect(rideau).not.toBeInTheDocument();
    expect(naviguer).not.toHaveBeenCalled();
  });
});

describe('AppLayout: expired session', () => {
  it('goes to sign-in despite unsaved input, and says the input was lost', async () => {
    const router = rendre();
    fireEvent.click(await screen.findByRole('button', { name: 'Charger' }));
    expect(await screen.findByText('Connexion', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/connexion');
    expect(router.state.location.search).toContain('expiree=1');
    expect(screen.queryByText('Quitter sans enregistrer ?')).not.toBeInTheDocument();
    expect(await screen.findByText(/ont été perdues\. Reconnectez-vous/)).toBeInTheDocument();
  });
});

describe('AppLayout: side menu', () => {
  it('stays unfolded, without fold button, on a wide window', async () => {
    rendre();
    const nav = await screen.findByRole('navigation', { name: 'Navigation principale' });
    expect(await within(nav).findByText('Étudiants')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Déplier le menu' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Replier le menu' })).not.toBeInTheDocument();
  });

  it('folds to its icons on a narrow window, every entry still named and the current page marked', async () => {
    fenetreEtroite();
    rendre();
    const nav = await screen.findByRole('navigation', { name: 'Navigation principale' });
    // Names stay readable by screen readers (and in tooltips), the current page marked.
    expect(await within(nav).findByRole('link', { name: 'Étudiants' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Établissement' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Notes de TD' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: /En-têtes/ })).toBeInTheDocument();
    expect(within(nav).queryByText('Étudiants', { selector: 'span:not([class])' })).not.toBeInTheDocument();
  });

  it('unfolds on request, and remembers it on the workstation', async () => {
    fenetreEtroite();
    rendre();
    const deplier = await screen.findByRole('button', { name: 'Déplier le menu' });
    expect(deplier).toHaveAttribute('aria-expanded', 'false');
    await act(async () => fireEvent.click(deplier));
    const replier = await screen.findByRole('button', { name: 'Replier le menu' });
    expect(replier).toHaveAttribute('aria-expanded', 'true');
    expect(localStorage.getItem(CLE_MENU_REPLIE)).toBe('0');
    await waitFor(() =>
      expect(
        within(screen.getByRole('navigation', { name: 'Navigation principale' })).getByText('Notes de TD'),
      ).toBeVisible(),
    );
  });
});
