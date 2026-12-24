import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import type { Moi } from '@fseg/contrats';
import { PageParcoursEtudiant } from './PageParcoursEtudiant';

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
  inscriptions: [{ id: 'i1', annee: '2026-2027', formation: 'L2 SEG', statut: 'NOUVEAU', date: '2026-10-02' }],
  paiements: null,
  autorisation: null,
  resultats: null,
};

const acquis = {
  id: 'a1',
  niveau: 'MATIERE',
  code: 'ECO1101',
  intitule: 'Microéconomie',
  anneeLibelle: '2025-2026',
  noteFinale: '12.5',
  noteTd: null,
  codeUe: 'UEX',
  creditsAcquis: '6',
  origine: 'CALCUL',
  referencePv: null,
  valide: true,
  validePar: null,
  annule: false,
  motifAnnulation: null,
  creeLe: '2026-07-01T10:00:00.000Z',
};

function rendre(droits: Moi['droits']) {
  const calls = mockApi({
    'GET /moi': testMoi(droits),
    'GET /etudiants/e1': fiche,
    'GET /etudiants/e1/acquis': [acquis],
  });
  renderWithProviders(<PageParcoursEtudiant />, {
    url: '/etudiants/e1/parcours',
    pattern: '/etudiants/:id/parcours',
  });
  return calls;
}

describe('É-22 Parcours', () => {
  it('without F-58 the programme is not asked for: the acquired panel shows with an explanation', async () => {
    const calls = rendre({ 'F-09': ['L'], 'F-60': ['L'] });
    expect(
      await screen.findByText(/Votre compte ne permet pas de consulter le programme de l'année/),
    ).toBeInTheDocument();
    expect(await screen.findByText(/ECO1101/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const chemins = calls.mock.calls.map(([u]) => new URL(String(u), 'http://localhost').pathname);
    expect(chemins).not.toContain('/api/v1/inscriptions/i1/programme');
  });

  it('with F-58 the programme is asked for and the explanation is not shown', async () => {
    const calls = rendre({ 'F-09': ['L'], 'F-58': ['L'], 'F-60': ['L'] });
    await waitFor(() =>
      expect(calls.mock.calls.map(([u]) => new URL(String(u), 'http://localhost').pathname)).toContain(
        '/api/v1/inscriptions/i1/programme',
      ),
    );
    expect(screen.queryByText(/Votre compte ne permet pas de consulter le programme/)).not.toBeInTheDocument();
  });
});
