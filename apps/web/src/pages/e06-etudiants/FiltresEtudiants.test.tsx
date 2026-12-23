import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageEtudiants } from './PageEtudiants';

/** Account that reads the students (F-09) but neither the years (F-01) nor the formations (F-02): SJ, ENS. */
function rendre() {
  const calls = mockApi({
    'GET /moi': testMoi({ 'F-09': ['L'] }),
    'GET /tableau-de-bord': {
      utilisateur: {},
      profils: [],
      annee: { id: 'a1', libelle: '2026-2027' },
      cartes: [],
      sessions: [],
      indicateurs: null,
    },
    'GET /referentiel/niveaux': [
      { id: 'n1', code: 'L1', libelle: 'Licence 1', libelleEn: 'Bachelor 1', ordre: 1, cycle: 'LIC', actif: true },
    ],
    'GET /etudiants': { elements: [], total: 0, page: 1, taille: 50 },
  });
  renderWithProviders(<PageEtudiants />, { url: '/etudiants', pattern: '/etudiants' });
  return calls;
}

describe('É-06 filters without the rights on the years and the formations', { timeout: 60_000 }, () => {
  it('makes no refused call: levels from the reference list, no speciality, the open year read-only', async () => {
    const calls = rendre();
    const annee = await screen.findByRole('textbox', { name: 'Année' }, { timeout: 20000 });
    await waitFor(() => expect(annee).toHaveValue('2026-2027'), { timeout: 20000 });
    expect(annee).toBeDisabled();
    expect(await screen.findByText('L1', {}, { timeout: 20000 })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Spécialité' })).not.toBeInTheDocument();
    expect(
      calls.mock.calls.some(([url]) => new URL(String(url), 'http://localhost').pathname.endsWith('/formations')),
    ).toBe(false);
    expect(
      calls.mock.calls.some(([url]) => new URL(String(url), 'http://localhost').pathname.endsWith('/annees')),
    ).toBe(false);
  });
});
