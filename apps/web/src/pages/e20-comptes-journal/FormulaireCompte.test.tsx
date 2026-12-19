import type { Compte, HabilitationsVue } from '@fseg/contrats';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { FormulaireCompte } from './FormulaireCompte';

const profil = (code: string, libelle: string) => ({ code, libelle, libelleEn: libelle, aValider: false, droits: [] });
const habilitations: HabilitationsVue = {
  modeSeparation: 'EQUIPE_REDUITE',
  profils: [profil('GS', 'Gestionnaire de scolarité'), profil('ADM', 'Administrateur'), profil('RE', 'Examens')],
  profilsComposes: [],
  incompatibilites: [['ADM', 'GS']],
  sousCondition: [],
};

const affectation = (profil: string, libelle: string, perimetre: Record<string, unknown> | null = null) => ({
  id: `aff-${profil}`,
  profil,
  libelle,
  libelleEn: libelle,
  perimetre,
  valideDu: null,
  valideAu: null,
  derogation: null,
  actif: true,
  enAttenteValidation: false,
  valideLe: null,
  enVigueur: true,
});

const compte = (extra: Partial<Compte> = {}): Compte => ({
  id: 'u1',
  identifiant: 'jc.mbarga',
  nom: 'MBARGA',
  prenoms: 'Jean',
  courriel: null,
  telephone: null,
  langue: 'fr',
  statut: 'ACTIF',
  bloqueJusqua: null,
  derniereConnexion: null,
  doitChangerMotDePasse: false,
  statutMotif: null,
  statutLe: null,
  creeLe: '2026-09-01T08:00:00.000Z',
  version: 3,
  affectations: [affectation('GS', 'Gestionnaire de scolarité', { niveaux: ['L1', 'L2'] })],
  cumuls: [],
  proprecompte: false,
  dernierAdministrateur: false,
  ...extra,
});

const ADMIN = { 'F-52': ['E' as const], 'F-53': ['E' as const] };
const MOTIF = 'Équipe réduite pendant les congés du titulaire.';

describe('É-20 Comptes: account form', { timeout: 60_000 }, () => {
  it('has no scope fields; a recorded scope is shown and never sent', async () => {
    const envois: unknown[] = [];
    mockApi({
      'GET /moi': testMoi(ADMIN),
      'POST /utilisateurs/u1/affectations': (body: unknown) => {
        envois.push(body);
        return compte();
      },
    });
    renderWithProviders(<FormulaireCompte opened onClose={() => {}} habilitations={habilitations} compte={compte()} />);
    expect(await screen.findByText(/Périmètre enregistré : L1 · L2\. Il n'est pas appliqué/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Niveaux')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Matières')).not.toBeInTheDocument();
    expect(screen.getByText('Dates de validité facultatives')).toBeInTheDocument();
    // A new profile is sent without any scope.
    await userEvent.click(screen.getByRole('checkbox', { name: /Examens/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(envois).toHaveLength(1));
    expect(envois[0]).toEqual({ profil: 'RE', valideDu: null, valideAu: null });
  });

  it('on one’s own account, the profiles are disabled with the reason (409 PROPRE_COMPTE)', async () => {
    mockApi({ 'GET /moi': testMoi(ADMIN) });
    renderWithProviders(
      <FormulaireCompte
        opened
        onClose={() => {}}
        habilitations={habilitations}
        compte={compte({ proprecompte: true })}
      />,
    );
    expect(
      await screen.findByText('Vous ne pouvez pas modifier vos propres profils : un autre administrateur doit le faire.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Examens/ })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Gestionnaire de scolarité/ })).toBeDisabled();
    // Identity stays editable.
    expect(screen.getByLabelText(/Nom/)).not.toBeDisabled();
  });

  it('shows the motif field asked by the server on its line, then sends it again with the motif', async () => {
    const corps: { profils: { profil: string; motif?: string }[] }[] = [];
    const message =
      "Le cumul des profils « Administrateur » et « Gestionnaire de scolarité » est une dérogation soumise à la validation du responsable de la faculté : le motif est obligatoire.";
    mockApi({
      'GET /moi': testMoi(ADMIN),
      'POST /utilisateurs': (body: unknown) => {
        const b = body as (typeof corps)[number];
        corps.push(b);
        return b.profils.some((p) => p.profil === 'ADM' && p.motif)
          ? { motDePasseProvisoire: 'provisoire-123', compte: compte({ identifiant: 'p.ndongo' }) }
          : {
              __status: 422,
              code: 'REGLE_METIER',
              message,
              champ: 'motif',
              params: { profil: 'Administrateur', autre: 'Gestionnaire de scolarité' },
            };
      },
    });
    renderWithProviders(<FormulaireCompte opened onClose={() => {}} habilitations={habilitations} />);
    fireEvent.change(await screen.findByLabelText(/Identifiant/), { target: { value: 'p.ndongo' } });
    fireEvent.change(screen.getByLabelText(/^Nom/), { target: { value: 'NDONGO' } });
    await userEvent.click(screen.getByRole('checkbox', { name: /Gestionnaire de scolarité/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Administrateur/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));

    const motif = await screen.findByRole('textbox', { name: /Motif de la dérogation/ });
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(corps[0]!.profils.find((p) => p.profil === 'ADM')).not.toHaveProperty('motif');
    fireEvent.change(motif, { target: { value: MOTIF } });
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));
    await waitFor(() => expect(corps).toHaveLength(2));
    expect(corps[1]!.profils).toEqual([
      { profil: 'GS', valideDu: null, valideAu: null },
      { profil: 'ADM', valideDu: null, valideAu: null, motif: MOTIF },
    ]);
  });
});
