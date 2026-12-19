import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageMaquette } from '.';

const ANNEE = {
  id: '00000000-0000-4000-8000-000000000001',
  libelle: '2027-2028',
  dateDebut: '2027-10-01T00:00:00.000Z',
  dateFin: '2028-09-30T00:00:00.000Z',
  statut: 'EN_PREPARATION',
};

describe('É-03 address of the page', () => {
  it('opens the years view for the card « années à valider » of É-02 (`?statut=EN_PREPARATION`)', async () => {
    mockApi({ 'GET /moi': testMoi({ 'F-01': ['E', 'L'] }), 'GET /annees': [ANNEE] });
    renderWithProviders(<PageMaquette />, {
      url: '/parametrage/maquette?statut=EN_PREPARATION',
      pattern: '/parametrage/maquette',
    });
    expect(await screen.findByRole('heading', { name: 'Années académiques' })).toBeInTheDocument();
  });
});
