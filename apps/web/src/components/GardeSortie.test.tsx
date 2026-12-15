import { MantineProvider } from '@mantine/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { cssVariablesResolver, theme } from '../theme';
import { GardeSortie } from './GardeSortie';

const LIEN = 'Autre page';
const SUIVANTE = 'Page suivante';

function renderGarde(enregistrer: () => Promise<boolean>, abandonner = vi.fn()) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            <GardeSortie actif invalides={1} enregistrer={enregistrer} abandonner={abandonner} />
            <Link to="/autre">{LIEN}</Link>
          </>
        ),
      },
      { path: '/autre', element: <p>{SUIVANTE}</p> },
    ],
    { initialEntries: ['/'] },
  );
  render(
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver}>
      <RouterProvider router={router} />
    </MantineProvider>,
  );
  return { router, abandonner };
}

describe('GardeSortie', () => {
  it('keeps the user on the page when they choose to stay', async () => {
    const { router } = renderGarde(() => Promise.resolve(true));
    fireEvent.click(screen.getByText(LIEN));
    expect(await screen.findByText('Quitter sans enregistrer ?')).toBeInTheDocument();
    expect(screen.getByText(/1 valeur invalide/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rester sur la page' }));
    expect(router.state.location.pathname).toBe('/');
  });

  it('saves then moves on, or stays when the save fails', async () => {
    const enregistrer = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { router } = renderGarde(enregistrer);
    fireEvent.click(screen.getByText(LIEN));
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer et continuer' })));
    expect(router.state.location.pathname).toBe('/');
    fireEvent.click(screen.getByText(LIEN));
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer et continuer' })));
    expect(await screen.findByText(SUIVANTE)).toBeInTheDocument();
    expect(enregistrer).toHaveBeenCalledTimes(2);
  });

  it('drops the pending input when the user leaves without saving', async () => {
    const { abandonner } = renderGarde(() => Promise.resolve(true));
    fireEvent.click(screen.getByText(LIEN));
    fireEvent.click(await screen.findByRole('button', { name: 'Quitter sans enregistrer' }));
    expect(await screen.findByText(SUIVANTE)).toBeInTheDocument();
    expect(abandonner).toHaveBeenCalled();
  });
});
