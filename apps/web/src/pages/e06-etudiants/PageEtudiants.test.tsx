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

describe('É-06 student record in the side panel (v3)', () => {
  it('opens the record beside the list, which keeps only its identifying columns', async () => {
    rendre('/etudiants?detail=e1');
    const panneau = await screen.findByRole('complementary', { name: "Fiche de l'étudiant" });
    expect(await within(panneau).findByRole('heading', { name: /ABEGA/ })).toBeInTheDocument();
    expect(within(panneau).getAllByText('26EM0001A').length).toBeGreaterThan(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const liste = screen.getByRole('table');
    expect(within(liste).getByText('Matricule')).toBeInTheDocument();
    expect(within(liste).queryByText('Sexe')).not.toBeInTheDocument();
  });

  it('opens on a row click and closes with Escape, giving the list all its columns back', async () => {
    rendre('/etudiants');
    fireEvent.click(await screen.findByText('26EM0001A'));
    const panneau = await screen.findByRole('complementary', { name: "Fiche de l'étudiant" });
    expect(within(screen.getByRole('table')).queryByText('Sexe')).not.toBeInTheDocument();
    fireEvent.keyDown(panneau, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
    expect(within(screen.getByRole('table')).getByText('Sexe')).toBeInTheDocument();
  });
});
