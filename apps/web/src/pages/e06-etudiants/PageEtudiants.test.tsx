import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageEtudiants } from './PageEtudiants';

const ligne = {
  id: 'e1',
  matricule: '26EM0001A',
  noms: 'ABEGA',
  prenoms: 'Prisca',
  dateNaissance: '2006-01-05',
  age: 20,
  sexe: 'F',
  inscription: { formation: 'L1 SEG', statut: 'NOUVEAU' },
  secoursNonConfirme: false,
  paiement: null,
};
const fiche = {
  id: 'e1',
  matricule: '26EM0001A',
  version: 1,
  origine: 'PREINSCRIPTION',
  identite: {
    noms: 'ABEGA',
    prenoms: 'Prisca',
    dateNaissance: '2006-01-05',
    age: 20,
    lieuNaissance: 'Ebolowa',
    sexe: 'F',
    nationalite: 'Camerounaise',
    region: null,
    departement: null,
    natureBac: null,
    anneeBac: null,
    mentionBac: null,
  },
  coordonnees: { telephone: null, email: null, adresse: null, personneAPrevenir: null, telephonePrevenir: null },
  secours: null,
  secoursNonConfirme: false,
  inscriptions: [{ id: 'i1', annee: '2026-2027', formation: 'L1 SEG', statut: 'NOUVEAU', date: '2026-10-02' }],
  paiements: null,
  autorisation: null,
  resultats: null,
};

function rendre(url: string) {
  mockApi({
    'GET /moi': testMoi({ 'F-09': ['L'] }),
    'GET /tableau-de-bord': {
      utilisateur: {},
      profils: [],
      annee: { id: 'a1', libelle: '2026-2027' },
      cartes: [],
      sessions: [],
      indicateurs: null,
    },
    'GET /etudiants': { elements: [ligne], total: 1, page: 1, taille: 50 },
    'GET /etudiants/e1': fiche,
    'GET /formations': [],
  });
  renderWithProviders(<PageEtudiants />, { url, pattern: '/etudiants' });
}

describe('É-06 student record in a large window (DA-55)', () => {
  it('opens the record in a window over the list, with its tabs on top', async () => {
    rendre('/etudiants?detail=e1');
    const fenetre = await screen.findByRole('dialog', {}, { timeout: 20000 });
    expect(await within(fenetre).findByRole('heading', { name: /ABEGA/ }, { timeout: 20000 })).toBeInTheDocument();
    expect(within(fenetre).getAllByText('26EM0001A').length).toBeGreaterThan(0);
    expect(within(fenetre).getByRole('tab', { name: 'Identité' })).toHaveAttribute('aria-selected', 'true');
  }, 60000);

  it('opens on a row click and closes with « Fermer »', async () => {
    rendre('/etudiants');
    fireEvent.click(await screen.findByText('26EM0001A', {}, { timeout: 20000 }));
    const fenetre = await screen.findByRole('dialog', {}, { timeout: 20000 });
    fireEvent.click(within(fenetre).getAllByRole('button', { name: 'Fermer' })[0]!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 10000 });
  }, 60000);
});
