import { ChangementMotDePasseSchema } from '@fseg/contrats';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageMotDePasse } from './PageMotDePasse';

describe('É-01 Mandatory password change', () => {
  it('sends a body the server accepts, confirmation included', async () => {
    let corps: unknown;
    mockApi({
      'GET /moi': testMoi({}, { doitChangerMotDePasse: true }),
      'GET /etablissement/entete-public': { __status: 404, code: 'INTROUVABLE', message: '' },
      'POST /auth/mot-de-passe': (body: unknown) => {
        corps = body;
        return undefined;
      },
    });
    renderWithProviders(<PageMotDePasse />, { url: '/mot-de-passe' });
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Nouveau mot de passe'), 'Nouveau-Mot-2026');
    await user.type(screen.getByLabelText(/^Confirm/), 'Nouveau-Mot-2026');
    await user.click(screen.getByRole('button', { name: /Enregistrer/ }));
    await waitFor(() => expect(corps).toBeDefined());
    expect(ChangementMotDePasseSchema.safeParse(corps).success).toBe(true);
  });
});
