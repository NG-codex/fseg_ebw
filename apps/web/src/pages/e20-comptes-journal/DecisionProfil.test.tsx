import type { AffectationVue } from '@fseg/contrats';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { DecisionProfil } from './DecisionProfil';

const affectation: AffectationVue = {
  id: 'aff-OSN',
  profil: 'OSN',
  libelle: 'Opérateur des notes',
  libelleEn: 'Marks operator',
  perimetre: null,
  valideDu: null,
  valideAu: null,
  derogation: null,
  actif: true,
  enAttenteValidation: true,
  derogationDoyen: true,
  motifValidation: null,
  valideLe: null,
  enVigueur: false,
};
const DOYEN = { 'F-53': ['V' as const, 'L' as const] };
const MOTIF = 'Dérogation accordée pour la session de janvier';

describe('É-20 decision of the Dean on a profile waiting for them (DA-64)', { timeout: 60_000 }, () => {
  it.each([
    ['Valider', 'valider', /Valider le profil/],
    ['Refuser', 'refuser', /Refuser le profil/],
  ])('%s asks a motif before sending it', async (bouton, route, titre) => {
    const envois: unknown[] = [];
    mockApi({
      'GET /moi': testMoi(DOYEN),
      [`POST /affectations-profils/aff-OSN/${route}`]: (body: unknown) => {
        envois.push(body);
        return {};
      },
    });
    renderWithProviders(
      <DecisionProfil
        affectation={affectation}
        identifiant="a.cisi"
        habilitations={undefined}
        incompatibleAvec={['OSE']}
      />,
    );
    await userEvent.click(await screen.findByRole('button', { name: bouton }));
    const dialogue = await screen.findByRole('dialog');
    expect(dialogue).toHaveTextContent(titre);
    if (route === 'valider') expect(dialogue).toHaveTextContent('incompatible avec : OSE');
    const confirmer = within(dialogue).getByRole('button', { name: bouton });
    expect(confirmer).toBeDisabled();
    fireEvent.change(within(dialogue).getByRole('textbox'), { target: { value: MOTIF } });
    expect(confirmer).not.toBeDisabled();
    await userEvent.click(confirmer);
    await waitFor(() => expect(envois).toEqual([{ motif: MOTIF }]));
  });
});
