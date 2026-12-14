import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { destinationApresConnexion, retourValide } from './destination';
import { PageConnexion } from './PageConnexion';

const nonConnecte = { __status: 401, code: 'NON_AUTHENTIFIE', message: 'Votre session a expiré.' };

async function seConnecter(identifiant: string, motDePasse: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Identifiant'), identifiant);
  await user.type(screen.getByLabelText('Mot de passe'), motDePasse);
  await user.click(screen.getByRole('button', { name: /Se connecter/ }));
}

describe('É-01 Sign-in', () => {
  it('sends the name and password to POST /auth/connexion', async () => {
    let corps: unknown;
    mockApi({
      'GET /moi': nonConnecte,
      'GET /etablissement/entete-public': { __status: 404, code: 'INTROUVABLE', message: '' },
      'POST /auth/connexion': (body: unknown) => {
        corps = body;
        return testMoi({});
      },
    });
    renderWithProviders(<PageConnexion />, { url: '/connexion' });
    await seConnecter('gs.dev', 'secret-123');
    await waitFor(() => expect(corps).toEqual({ identifiant: 'gs.dev', motDePasse: 'secret-123' }));
  });

  it('never says whether the name or the password is wrong', async () => {
    mockApi({
      'GET /moi': nonConnecte,
      'GET /etablissement/entete-public': { __status: 404, code: 'INTROUVABLE', message: '' },
      'POST /auth/connexion': { __status: 401, code: 'IDENTIFIANTS_INVALIDES', message: 'Identifiants invalides.' },
    });
    renderWithProviders(<PageConnexion />, { url: '/connexion' });
    await seConnecter('gs.dev', 'mauvais');
    expect(await screen.findByRole('alert')).toHaveTextContent('Identifiant ou mot de passe incorrect.');
  });

  it('gives the end of a temporary block sent in params.jusqua', async () => {
    mockApi({
      'GET /moi': nonConnecte,
      'GET /etablissement/entete-public': { __status: 404, code: 'INTROUVABLE', message: '' },
      'POST /auth/connexion': {
        __status: 429,
        code: 'TROP_DE_TENTATIVES',
        message: 'Trop de tentatives.',
        params: { jusqua: '2026-12-12T10:45:00.000Z' },
      },
    });
    renderWithProviders(<PageConnexion />, { url: '/connexion' });
    await seConnecter('gs.dev', 'mauvais');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Réessayez après \d{2}:\d{2}/);
  });
});

describe('É-01 destination after sign-in', () => {
  it('goes first to the mandatory password change, keeping the requested page', () => {
    const moi = testMoi({}, { doitChangerMotDePasse: true });
    expect(destinationApresConnexion(moi, '/etudiants')).toBe('/mot-de-passe?retour=%2Fetudiants');
  });

  it('opens the requested internal page, otherwise the dashboard', () => {
    expect(destinationApresConnexion(testMoi({}), '/etudiants?page=2')).toBe('/etudiants?page=2');
    expect(destinationApresConnexion(testMoi({}), null)).toBe('/');
  });

  it('refuses an external or sign-in address as return target', () => {
    expect(retourValide('https://exemple.org')).toBeNull();
    expect(retourValide('//exemple.org')).toBeNull();
    expect(retourValide('/connexion')).toBeNull();
  });
});
