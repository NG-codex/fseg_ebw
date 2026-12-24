import type { ListeParcours, Moi } from '@fseg/contrats';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageListeParcours } from '.';

configure({ asyncUtilTimeout: 10_000 });

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
};
const etudiant = (n: number, noms: string, formation: string, etat: 'A_GENERER' | 'A_VALIDER' | 'VALIDE') => ({
  inscriptionId: id(200 + n),
  etudiantId: id(300 + n),
  matricule: `26EM00${n}0A`,
  noms,
  prenoms: 'Essai',
  formation,
  filiere: formation.split(' ')[1]!,
  specialite: null,
  etatProgramme: etat,
});
const NIVEAUX = [
  { id: id(11), code: 'L1', libelle: 'Licence 1', libelleEn: 'Bachelor year 1' },
  { id: id(12), code: 'L2', libelle: 'Licence 2', libelleEn: 'Bachelor year 2' },
];
const liste = (niveau: (typeof NIVEAUX)[number]): ListeParcours => ({
  annee: { id: ANNEE.id, libelle: ANNEE.libelle },
  niveaux: NIVEAUX,
  niveau,
  compteurs: { redoublants: 2, dettes: 1, passages: 1, aValider: 2 },
  limitesDettes: { maxUe: 2, maxCredits: null },
  redoublants: [
    {
      ...etudiant(1, 'ATANGANA', `${niveau.code} SEG`, 'A_VALIDER'),
      redoublements: { nombre: 3, maximum: 2, depassement: true },
      reprises: ['MAT101', 'ECO102'],
      dispensees: ['GES103'],
    },
    {
      ...etudiant(2, 'BELLA', `${niveau.code} ECO`, 'VALIDE'),
      redoublements: { nombre: 1, maximum: 2, depassement: false },
      reprises: ['ECO102'],
      dispensees: [],
    },
  ],
  dettes: [{ ...etudiant(3, 'ESSOMBA', 'L2 SEG', 'A_VALIDER'), niveauInscription: 'L2', codes: ['MAT101'] }],
  passages: [
    {
      ...etudiant(3, 'ESSOMBA', 'L2 SEG', 'A_VALIDER'),
      niveauInscription: 'L2',
      nombreDettes: 1,
      ues: 1,
      credits: '4.00',
    },
  ],
});

function render(droits: Moi['droits'] = { 'F-58': ['L'], 'F-01': ['L'] }, url = '/parcours') {
  const calls = mockApi({
    'GET /moi': testMoi(droits),
    'GET /annees': [ANNEE],
    'POST /programmes/generer': { inscriptions: 40, lignesCreees: 480, programmesValidesIgnores: 1 },
    'GET /acquis/a-valider': [{ anneeLibelle: '2025-2026', referencePv: 'PV-L1-SEG', acquis: 12, etudiants: 4 }],
    'POST /acquis/valider': { anneeLibelle: '2025-2026', referencePv: 'PV-L1-SEG', acquis: 12, etudiants: 4 },
    'GET /parcours': (_b: unknown, u: URL) => liste(u.searchParams.get('niveau') === 'L2' ? NIVEAUX[1]! : NIVEAUX[0]!),
  });
  renderWithProviders(<PageListeParcours />, { url, pattern: '/parcours' });
  return calls;
}

// Slow machines: each case renders the whole page with its providers.
const cas = (nom: string, f: () => Promise<void>) => it(nom, f, 40_000);

describe('É-22 list by level (/parcours)', () => {
  cas('shows one tab per level and three separate tables, without any mark', async () => {
    const calls = render();
    expect(await screen.findByRole('heading', { name: 'Parcours par niveau' })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Licence 1' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Licence 2' })).toBeInTheDocument();
    expect(screen.getByText('Redoublants du niveau')).toBeInTheDocument();
    expect(screen.getByText('Dettes dans ce niveau')).toBeInTheDocument();
    expect(screen.getByText('Passages conditionnels vers le niveau supérieur')).toBeInTheDocument();
    // RG-25: above the maximum of repeats.
    expect(screen.getByText('3 (au-delà de 2)')).toBeInTheDocument();
    expect(screen.getByText('MAT101, ECO102')).toBeInTheDocument();
    // The name opens the study record of the inscription.
    const lien = screen.getAllByRole('link', { name: 'ATANGANA Essai' })[0]!;
    expect(lien).toHaveAttribute('href', `/etudiants/${id(301)}/parcours?inscription=${id(201)}`);
    expect(screen.getByText(/limite des dettes : 2 UE/)).toBeInTheDocument();
    const appel = calls.mock.calls.map(([u]) => String(u)).find((u) => u.includes('/parcours'))!;
    expect(appel).toContain(`annee=${ANNEE.id}`);
  });

  cas('switches level by tab and filters the three tables by programme state', async () => {
    const calls = render();
    fireEvent.click(await screen.findByRole('tab', { name: 'Licence 2' }));
    await waitFor(() =>
      expect(calls.mock.calls.some(([u]) => String(u).includes('/parcours') && String(u).includes('niveau=L2'))).toBe(
        true,
      ),
    );
    await screen.findByText(/Licence 2, 2026-2027/);
    fireEvent.click(screen.getByRole('textbox', { name: 'État du programme' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Validé', hidden: true }));
    const redoublants = screen.getByRole('region', { name: 'Redoublants du niveau' });
    await waitFor(() => expect(within(redoublants).queryByText('ATANGANA Essai')).not.toBeInTheDocument());
    expect(within(redoublants).getByText('BELLA Essai')).toBeInTheDocument();
  });

  cas('prints the level list as a PDF in the interface language', async () => {
    const calls = render();
    fireEvent.click(await screen.findByRole('button', { name: 'Imprimer la liste du niveau' }));
    await waitFor(() => expect(calls.mock.calls.some(([u]) => String(u).includes('/parcours/impression?'))).toBe(true));
    const appel = calls.mock.calls.map(([u]) => String(u)).find((u) => u.includes('/parcours/impression'))!;
    expect(appel).toContain('niveau=L1');
    expect(appel).toContain('langue=fr');
  });

  cas('generates the programmes of the level in one call, only with F-58 E', async () => {
    const calls = render({ 'F-58': ['L', 'E'], 'F-01': ['L'] });
    fireEvent.click(await screen.findByRole('button', { name: 'Générer les programmes du niveau' }));
    const trouver = () => calls.mock.calls.find(([u]) => String(u).includes('/programmes/generer'));
    await waitFor(() => expect(trouver()).toBeDefined());
    const appel = trouver()!;
    expect(JSON.parse(String(appel[1]?.body))).toEqual({ annee: ANNEE.id, niveau: NIVEAUX[0]!.id });
  });

  cas('validates the imported credits of one PV after a confirmation (F-59 V)', async () => {
    const calls = render({ 'F-58': ['L'], 'F-59': ['V'], 'F-01': ['L'] });
    fireEvent.click(await screen.findByRole('button', { name: 'Valider le PV PV-L1-SEG' }));
    const dialogue = await screen.findByRole('dialog');
    expect(within(dialogue).getByText(/12 acquis de 4 étudiant/)).toBeInTheDocument();
    fireEvent.click(within(dialogue).getByRole('button', { name: 'Valider ce PV' }));
    const trouver = () => calls.mock.calls.find(([u]) => String(u).endsWith('/acquis/valider'));
    await waitFor(() => expect(trouver()).toBeDefined());
    expect(JSON.parse(String(trouver()![1]?.body))).toEqual({ anneeLibelle: '2025-2026', referencePv: 'PV-L1-SEG' });
  });

  cas('hides the generation without F-58 E, and the credits to validate without F-59 V', async () => {
    render();
    await screen.findByRole('button', { name: 'Imprimer la liste du niveau' });
    expect(screen.queryByRole('button', { name: 'Générer les programmes du niveau' })).not.toBeInTheDocument();
    expect(screen.queryByText('Acquis importés à valider')).not.toBeInTheDocument();
  });
});
