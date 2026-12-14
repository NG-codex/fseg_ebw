import type { Apercu } from '@fseg/contrats';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { ApercuImprime } from './ApercuImprime';
import { saisie, valeursVides } from './valeursEtablissement';

const apercu: Apercu = {
  typeDocument: 'RELEVE_NOTES',
  entete: {
    disposition: 'TEXTE_LOGO_TEXTE',
    lignesFr: [],
    lignesEn: [],
    coordonnees: null,
    logos: {} as Apercu['entete']['logos'],
  },
  signataires: [{ qualite: 'Le Doyen', qualiteEn: 'The Dean', nom: null }],
  pied: {
    disposition: 'CENTREE',
    lignesFr: [],
    lignesEn: [],
    mention: { fr: 'Document à conserver', en: 'Keep this document' },
    elements: [{ element: 'pagination', position: 'DROITE' }],
  },
};

describe('É-21 printed preview (POST /etablissement/apercu and /apercu/rendu)', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:page', revokeObjectURL: () => undefined }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends the draft and the chosen type, shows the rendered page and the data the server prints', async () => {
    const corps: unknown[] = [];
    const api = mockApi({
      'GET /moi': testMoi({ 'F-57': ['L'] }),
      'POST /etablissement/apercu': (b: unknown) => (corps.push(b), apercu),
      'POST /etablissement/apercu/rendu': 'PNG',
    });
    renderWithProviders(<ApercuImprime lireContenu={() => saisie(valeursVides())} typeInitial="RELEVE_NOTES" />);
    await userEvent.click(screen.getByRole('button', { name: 'Aperçu imprimé' }));

    expect(await screen.findByRole('img', { name: "Page d'exemple du document imprimé" })).toHaveAttribute(
      'src',
      'blob:page',
    );
    expect(screen.getByText('Le Doyen')).toBeInTheDocument();
    expect(screen.getByText('Document à conserver')).toBeInTheDocument();
    expect(screen.getByText('Pagination « Page x/y » (Droite)')).toBeInTheDocument();
    expect(corps[0]).toMatchObject({ typeDocument: 'RELEVE_NOTES', contenu: saisie(valeursVides()) });
    const rendu = api.mock.calls.find(([u]) => String(u).includes('/etablissement/apercu/rendu'));
    expect(String(rendu?.[0])).toContain('format=png');
  });
});
