import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../test/render';
import { RechercheRapide } from './RechercheRapide';
import { ecransTrouves, normaliser } from './rechercheRapide';

describe('Quick search', () => {
  it('compares without accents nor case, every typed word', () => {
    expect(normaliser('  Évaluations ')).toBe('evaluations');
    const menu = [
      { key: 'etudiants', path: '/etudiants', phase: 1, fonctions: [] },
      { key: 'notesTd', path: '/evaluations/td', phase: 1, fonctions: [] },
    ] as const;
    const libelles: Record<string, string> = { etudiants: 'Étudiants', notesTd: 'Notes de TD' };
    expect(ecransTrouves(menu, 'etud', (e) => libelles[e.key]!).map((e) => e.key)).toEqual(['etudiants']);
    expect(ecransTrouves(menu, 'td notes', (e) => libelles[e.key]!).map((e) => e.key)).toEqual(['notesTd']);
    expect(ecransTrouves(menu, '   ', (e) => libelles[e.key]!)).toEqual([]);
  });

  it('finds the screens the account may open and, with F-09 L, students by name', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-09': ['L'] }),
      'GET /etudiants': {
        elements: [
          {
            id: 'e1',
            matricule: '25EM0142A',
            noms: 'MBALLA',
            prenoms: 'Ange',
            dateNaissance: '2006-01-05',
            age: 20,
            sexe: 'F',
            inscription: null,
          },
        ],
        total: 1,
        page: 1,
      },
    });
    renderWithProviders(<RechercheRapide />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Rechercher/ }));
    await user.type(await screen.findByRole('combobox', { name: 'Rechercher un étudiant ou un écran' }), 'etud');
    expect(await screen.findByRole('option', { name: /Étudiants/ })).toBeInTheDocument();
    await user.clear(screen.getByRole('combobox'));
    await user.type(screen.getByRole('combobox'), 'mballa');
    expect(await screen.findByRole('option', { name: /MBALLA Ange/ })).toBeInTheDocument();
  });

  it('does not search students without the right to list them', async () => {
    mockApi({ 'GET /moi': testMoi({}) });
    renderWithProviders(<RechercheRapide />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Rechercher/ }));
    expect(await screen.findByRole('combobox', { name: 'Rechercher un écran' })).toBeInTheDocument();
    await user.type(screen.getByRole('combobox'), 'mballa');
    expect(await screen.findByText('Aucun résultat pour « mballa ».')).toBeInTheDocument();
  });
});
