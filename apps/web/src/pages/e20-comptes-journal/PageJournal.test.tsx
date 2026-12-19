import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageJournal } from './PageJournal';

const base = {
  'GET /moi': testMoi({ 'F-55': ['L'] }),
  'GET /journal': { elements: [], total: 0, page: 1, taille: 50 },
};

describe('É-20 Journal: integrity check (POST /audit/verification)', { timeout: 60_000 }, () => {
  it('reports an intact journal with the number of lines checked', async () => {
    const api = mockApi({
      ...base,
      'POST /audit/verification': { valide: true, lignesVerifiees: 1250, derniereEmpreinte: 'ab', rupture: null },
    });
    renderWithProviders(<PageJournal />);
    await userEvent.click(await screen.findByRole('button', { name: /Vérifier l'intégrité/ }));
    expect(await screen.findByText('Journal intègre')).toBeInTheDocument();
    expect(screen.getByText(/1\s250 lignes vérifiées/)).toBeInTheDocument();
    expect(api.mock.calls.some(([u, i]) => String(u).endsWith('/audit/verification') && i?.method === 'POST')).toBe(
      true,
    );
  });

  it('names the first line changed outside the application', async () => {
    mockApi({
      ...base,
      'POST /audit/verification': {
        valide: false,
        lignesVerifiees: 40,
        derniereEmpreinte: 'cd',
        rupture: { id: '37', raison: 'EMPREINTE' },
      },
    });
    renderWithProviders(<PageJournal />);
    await userEvent.click(await screen.findByRole('button', { name: /Vérifier l'intégrité/ }));
    expect(await screen.findByText("Journal modifié en dehors de l'application")).toBeInTheDocument();
    expect(screen.getByText(/La ligne n° 37 a été modifiée en dehors de l'application/)).toBeInTheDocument();
  });

  it('explains the refusal to a reader of part of the journal (DROIT_INSUFFISANT, perimetre complet)', async () => {
    mockApi({
      ...base,
      'POST /audit/verification': {
        __status: 403,
        code: 'DROIT_INSUFFISANT',
        message: "Vous n'avez pas le droit d'effectuer cette action.",
        params: { fonction: 'F-55', niveau: 'L', perimetre: 'complet' },
      },
    });
    renderWithProviders(<PageJournal />);
    await userEvent.click(await screen.findByRole('button', { name: /Vérifier l'intégrité/ }));
    expect(await screen.findByText('Vérification réservée')).toBeInTheDocument();
    expect(screen.getByText(/réservée aux personnes qui consultent le journal en entier/)).toBeInTheDocument();
    expect(screen.queryByText("Vous n'avez pas le droit d'effectuer cette action.")).not.toBeInTheDocument();
  });

  it('keeps the message of the server for any other refusal', async () => {
    mockApi({
      ...base,
      'POST /audit/verification': {
        __status: 403,
        code: 'DROIT_INSUFFISANT',
        message: "Vous n'avez pas le droit d'effectuer cette action.",
        params: { fonction: 'F-55', niveau: 'L' },
      },
    });
    renderWithProviders(<PageJournal />);
    await userEvent.click(await screen.findByRole('button', { name: /Vérifier l'intégrité/ }));
    expect(await screen.findByText(/Vous n'avez pas le droit d'effectuer cette action\./)).toBeInTheDocument();
    expect(screen.queryByText('Vérification réservée')).not.toBeInTheDocument();
  });
});
