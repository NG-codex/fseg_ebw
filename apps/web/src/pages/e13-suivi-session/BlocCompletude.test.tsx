import type { Moi, Session, SuiviSession } from '@fseg/contrats';
import { configure, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { BlocCompletude } from './BlocCompletude';

configure({ asyncUtilTimeout: 20_000 });

const SESSION = '00000000-0000-4000-8000-000000000010';

const session = (etat: Session['etat']): Session => ({
  id: SESSION,
  anneeId: '00000000-0000-4000-8000-000000000001',
  annee: '2026-2027',
  semestre: 1,
  type: 'NORMALE',
  etat,
  version: 4,
  frise: [],
  historique: [],
  modeCalcul: 'PONDERE',
  actionsPermises: [],
});

const suivi: SuiviSession = {
  sessionId: SESSION,
  etat: 'OUVERTE',
  type: 'NORMALE',
  version: 4,
  completude: { epreuves: [], anomalies: 0 },
  calcul: null,
  executions: [],
  synthese: [],
  rattrapage: null,
};

function render(etat: Session['etat'], droits: Moi['droits']) {
  const calls = mockApi({
    'GET /moi': testMoi(droits),
    'GET /tableau-de-bord': { utilisateur: {}, profils: [], annee: null, cartes: [], sessions: [], indicateurs: null },
    [`POST /sessions/${SESSION}/epreuves/generer`]: { epreuvesCreees: 3 },
  });
  renderWithProviders(<BlocCompletude session={session(etat)} suivi={suivi} />);
  return calls;
}

describe('É-13 « Générer les épreuves » (F-76 E, RG-19)', { timeout: 60_000 }, () => {
  it('builds the missing épreuves of an open session on demand', async () => {
    const calls = render('OUVERTE', { 'F-76': ['E', 'L'] });
    fireEvent.click(await screen.findByRole('button', { name: 'Générer les épreuves' }));
    await waitFor(() =>
      expect(
        calls.mock.calls.some(
          ([url, init]) => String(url).endsWith(`/sessions/${SESSION}/epreuves/generer`) && init?.method === 'POST',
        ),
      ).toBe(true),
    );
  });

  it('disabled once the entry is checked: the server builds them only while the session is open or in entry', async () => {
    render('CONTROLEE', { 'F-76': ['E', 'L'] });
    expect(await screen.findByRole('button', { name: 'Générer les épreuves' })).toBeDisabled();
  });

  it('hidden without the entry right on the sessions', async () => {
    render('OUVERTE', { 'F-76': ['L'] });
    await screen.findByRole('heading', { name: 'Complétude' });
    expect(screen.queryByRole('button', { name: 'Générer les épreuves' })).not.toBeInTheDocument();
  });
});
