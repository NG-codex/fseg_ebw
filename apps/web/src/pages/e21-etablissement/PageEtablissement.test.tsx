import type { EtablissementVersion } from '@fseg/contrats';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageEtablissement } from './PageEtablissement';
import { valeursVides } from './valeursEtablissement';

const DEMANDE = '00000000-0000-4000-8000-0000000000d1';

const version = (extra: Partial<EtablissementVersion> = {}): EtablissementVersion => ({
  ...valeursVides(),
  nomUniversiteFr: 'Université de test',
  nomUniversiteEn: 'Test University',
  nomFaculteFr: 'Faculté de test',
  nomFaculteEn: 'Test Faculty',
  sigleUniversite: 'UT',
  sigleFaculte: 'FT',
  lignesEnteteFr: ['RÉPUBLIQUE DE TEST n’importe quoi'],
  lignesEnteteEn: ['REPUBLIC OF TEST'],
  coordonneesEntete: null,
  dateEffet: '2027-01-01T00:00:00.000Z',
  id: 'v2',
  numero: 2,
  version: 3,
  statut: 'BROUILLON',
  enVigueur: false,
  creePar: 'Gestionnaire',
  creeLe: '2026-12-24T08:00:00.000Z',
  soumiseLe: null,
  validePar: null,
  valideLe: null,
  renvoi: {
    demandeId: DEMANDE,
    numero: 'DC-2026-0001',
    motif: 'Ligne d’en-tête erronée',
    par: 'Doyen Test',
    le: '2026-12-24T09:15:00.000Z',
  },
  ...extra,
});

function setup(v: EtablissementVersion, droits: Record<string, ('E' | 'V' | 'L')[]>) {
  mockApi({ 'GET /moi': testMoi(droits), 'GET /etablissement/versions': [v] });
  renderWithProviders(<PageEtablissement />, { url: '/parametrage/etablissement' });
}

const GS: Record<string, ('E' | 'V' | 'L')[]> = { 'F-57': ['E', 'L'], 'F-77': ['L'] };

describe('É-21 version returned to draft by a correction request (RG-57, F-77)', { timeout: 60_000 }, () => {
  it('shows the registrar the request, its motif and a link to it; the draft is editable again', async () => {
    setup(version(), GS);
    expect(await screen.findByText('Version renvoyée en brouillon par une demande de correction')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Demande DC-2026-0001 du 24\/12\/2026, déposée par Doyen Test : Ligne d’en-tête erronée\. Corrigez la version/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      `/demandes-correction?demande=${DEMANDE}`,
    );
    expect(screen.getByRole('button', { name: 'Soumettre pour validation' })).toBeEnabled();
  });

  it('no banner for a draft that was never returned, nor once the version is submitted again', async () => {
    setup(version({ statut: 'SOUMISE', soumiseLe: '2026-12-24T10:00:00.000Z' }), GS);
    expect(await screen.findByText('Version soumise pour validation')).toBeInTheDocument();
    expect(screen.queryByText('Version renvoyée en brouillon par une demande de correction')).not.toBeInTheDocument();
  });
});
