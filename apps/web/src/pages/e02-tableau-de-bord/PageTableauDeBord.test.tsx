import type { TableauDeBord } from '@fseg/contrats';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { lienCarte } from './liensCartes';
import { PageTableauDeBord } from './PageTableauDeBord';

const tableau = (partiel: Partial<TableauDeBord>): TableauDeBord => ({
  utilisateur: { nom: 'NDONGO', prenoms: 'Martin' },
  profils: [{ code: 'RE', libelle: 'Responsable des examens' }],
  annee: { id: 'a1', libelle: '2026-2027' },
  cartes: [],
  sessions: [],
  indicateurs: null,
  ...partiel,
});

describe('É-02 Dashboard', () => {
  it('shows each card with its count, its plural label and a link to the target screen with its filters', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-25': ['V', 'L'] }, { nom: 'NDONGO', prenoms: 'Martin' }),
      'GET /tableau-de-bord': tableau({
        cartes: [
          {
            code: 'EPREUVES_A_CONTROLER',
            compteur: 6,
            ecran: 'E-12',
            filtres: { session: 's1' },
            details: [],
            complements: {},
          },
          { code: 'NOTES_TD_A_VALIDER', compteur: 1, ecran: 'E-09', filtres: {}, details: [], complements: {} },
        ],
      }),
    });
    renderWithProviders(<PageTableauDeBord />);

    const controle = (await screen.findByText('épreuves à contrôler')).closest('article')!;
    expect(within(controle).getByText('6')).toBeInTheDocument();
    expect(within(controle).getByRole('link')).toHaveAttribute('href', '/evaluations/controle?session=s1');
    const td = screen.getByText('matière : notes de TD à valider').closest('article')!;
    expect(within(td).getByRole('link')).toHaveAttribute('href', '/evaluations/td');
    expect(screen.getByText(/M\. Ndongo/)).toBeInTheDocument();
  });

  it('says that nothing is pending when the server sends no card (criterion 3)', async () => {
    mockApi({ 'GET /moi': testMoi({}), 'GET /tableau-de-bord': tableau({}) });
    renderWithProviders(<PageTableauDeBord />);
    expect(await screen.findByText('Rien en attente pour vous.')).toBeInTheDocument();
    expect(screen.getByText('Aucune session pour cette année.')).toBeInTheDocument();
  });

  it('lists the sessions of the year with their state and progress', async () => {
    mockApi({
      'GET /moi': testMoi({}),
      'GET /tableau-de-bord': tableau({
        sessions: [{ id: 's1', semestre: 1, type: 'NORMALE', etat: 'SAISIE', progression: 25 }],
      }),
    });
    renderWithProviders(<PageTableauDeBord />);
    const ligne = (await screen.findByText('Semestre 1')).closest('tr')!;
    expect(within(ligne).getByText('Session normale')).toBeInTheDocument();
    expect(within(ligne).getByText('Saisie')).toBeInTheDocument();
    expect(within(ligne).getByText('25 %')).toBeInTheDocument();
  });
});

describe('É-02 card links', () => {
  it('has no link for a screen of a phase not yet delivered', () => {
    expect(lienCarte({ ecran: 'E-16', filtres: {} })).toBeNull();
  });
});
