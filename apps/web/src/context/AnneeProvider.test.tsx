import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../test/render';
import { useAnnee } from './annee';

function Annee() {
  const { annee, label } = useAnnee();
  return <p>{annee ? `${annee.id} ${label}` : 'aucune'}</p>;
}

describe('Current academic year', () => {
  it('takes the open year of the dashboard for an account that does not read the years (no F-01)', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-23': ['E'] }),
      'GET /tableau-de-bord': {
        utilisateur: { nom: 'X', prenoms: 'Y' },
        profils: [],
        annee: { id: 'a1', libelle: '2026-2027' },
        cartes: [],
        sessions: [],
        indicateurs: null,
      },
    });
    renderWithProviders(<Annee />);
    expect(await screen.findByText('a1 2026-2027')).toBeInTheDocument();
  });

  it('reads the years when the account may (F-01)', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-01': ['L'] }),
      'GET /annees': [
        { id: 'a0', libelle: '2025-2026', statut: 'CLOTUREE', dateDebut: '2025-10-01', dateFin: '2026-09-30' },
        { id: 'a1', libelle: '2026-2027', statut: 'OUVERTE', dateDebut: '2026-10-01', dateFin: '2027-09-30' },
      ],
    });
    renderWithProviders(<Annee />);
    expect(await screen.findByText('a1 2026-2027')).toBeInTheDocument();
  });
});
