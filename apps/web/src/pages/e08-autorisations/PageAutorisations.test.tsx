import type { Moi } from '@fseg/contrats';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageAutorisations } from '.';

configure({ asyncUtilTimeout: 10_000 });

/** The shared modal frame titles its dialog with a heading: find the dialog through it. */
const dialogue = async (name: string | RegExp) =>
  (await screen.findByRole('heading', { name })).closest<HTMLElement>('[role="dialog"]')!;

/** Student name of a list row: surnames in bold, first names in regular weight (v3), read as one text. */
const nom = (texte: string) => (_: string, el: Element | null) =>
  el?.firstElementChild?.tagName === 'STRONG' && el.textContent === texte;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
};
const ref = (n: number, code: string, libelle = code) => ({ id: id(n), code, libelle, libelleEn: null });
const formation = (n: number, niveau: number, specialite: ReturnType<typeof ref> | null = null) => ({
  id: id(n),
  anneeId: id(1),
  niveau: { ...ref(80 + niveau, `L${niveau}`), libelle: `Licence ${niveau}`, ordre: niveau, cycle: ref(79, 'L') },
  filiere: ref(78, 'SEG', 'Sciences économiques et gestion'),
  specialite,
});
const L1 = formation(71, 1);
const L2 = formation(72, 2);
const L2CCA = formation(73, 2, ref(77, 'CCA', 'Comptabilité, contrôle et audit'));

const ligne = (n: number, nom: string, totalDroits: number, extra: Record<string, unknown> = {}) => ({
  inscriptionId: id(200 + n),
  etudiantId: id(300 + n),
  matricule: `25EM01${n}0A`,
  noms: nom,
  prenoms: 'Jean',
  formationId: L1.id,
  niveau: 'L1',
  specialite: null,
  totalDroits,
  seuil: 25000,
  resteAPayer: Math.max(0, 25000 - totalDroits),
  fraisAnnee: 'PAYES_PREINSCRIPTION',
  autorise: totalDroits >= 25000,
  motifs: totalDroits >= 25000 ? [] : ['DROITS'],
  moratoire: null,
  ...extra,
});
const MORATOIRE = { id: id(400), referenceDecision: 'DEC-2026-084', echeance: '2027-01-31', valide: true };
const liste = (semestre: number, elements: { autorise: boolean }[]) => ({
  anneeId: id(1),
  semestre,
  seuil: semestre === 1 ? 25000 : 50000,
  inscrits: elements.length,
  autorises: elements.filter((e) => e.autorise).length,
  nonAutorises: elements.filter((e) => !e.autorise).length,
  elements,
});
const LIGNES = [
  ligne(1, 'ABENA', 25000),
  ligne(2, 'BILOUNGA', 24999),
  ligne(3, 'EKANI', 15000, { autorise: true, motifs: [], moratoire: MORATOIRE }),
  ligne(4, 'NKOLO', 10000, {
    moratoire: { ...MORATOIRE, id: id(401), referenceDecision: 'DEC-2026-091', valide: false },
  }),
  ligne(5, 'ONDOA', 0),
];

function render(
  droits: Record<string, 'E' | 'V' | 'L'>,
  extra: Record<string, unknown> = {},
  url = '/inscriptions/autorisations',
) {
  const calls = mockApi({
    'GET /moi': testMoi(
      Object.fromEntries(
        Object.entries({ 'F-01': 'L', 'F-15': 'L', ...droits }).map(([f, n]) => [f, n === 'L' ? ['L'] : [n, 'L']]),
      ) as Moi['droits'],
    ),
    'GET /annees': [ANNEE],
    'GET /formations': [L2CCA, L2, L1],
    'GET /autorisations': (_: unknown, u: URL) =>
      liste(Number(u.searchParams.get('semestre')), u.searchParams.get('formation') === L1.id ? LIGNES : []),
    ...extra,
  });
  renderWithProviders(<PageAutorisations />, { url, pattern: '/inscriptions/autorisations' });
  return calls;
}

const requested = (calls: ReturnType<typeof mockApi>, path: string) =>
  calls.mock.calls.map(([u]) => new URL(String(u), 'http://localhost')).filter((u) => u.pathname === `/api/v1${path}`);

describe('É-08 Autorisations à composer', { timeout: 60_000 }, () => {
  it('splits the students: 25 000 allowed, 24 999 not (critère 1); validated moratorium allowed (critère 4)', async () => {
    const calls = render({});
    const autorises = await screen.findByRole('tab', { name: 'Autorisés (2)' });
    expect(autorises).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Non autorisés (3)' })).toBeInTheDocument();
    // First formation by level, semester 1 by default.
    expect(requested(calls, '/autorisations').at(-1)?.searchParams.toString()).toBe(
      `annee=${ANNEE.id}&semestre=1&formation=${L1.id}`,
    );
    expect(
      screen.getByText(/5 étudiants inscrits en L1 \w+ ; seuil du semestre 1 : 25\s000\sFCFA/),
    ).toBeInTheDocument();

    const panel = screen.getByRole('tabpanel');
    expect(
      within(within(panel).getByText(nom('ABENA Jean')).closest('tr')!).getByText('Seuil atteint'),
    ).toBeInTheDocument();
    expect(
      within(within(panel).getByText(nom('EKANI Jean')).closest('tr')!).getByText(
        "Moratoire n° DEC-2026-084 jusqu'au 31/01/2027",
      ),
    ).toBeInTheDocument();
    expect(within(panel).queryByText(nom('BILOUNGA Jean'))).not.toBeInTheDocument();
  });

  it('a moratorium not validated by RF has no effect (critère 5); shows what is missing', async () => {
    render({}, {}, '/inscriptions/autorisations?onglet=non-autorises');
    const panel = await screen.findByRole('tabpanel');
    const nkolo = (await within(panel).findByText(nom('NKOLO Jean'))).closest('tr')!;
    expect(
      within(nkolo).getByText('Moratoire n° DEC-2026-091 non validé par le responsable de la faculté'),
    ).toBeInTheDocument();
    expect(within(nkolo).getByText('Seuil non atteint')).toBeInTheDocument();
    expect(
      within(within(panel).getByText(nom('BILOUNGA Jean')).closest('tr')!).getByText(/1\sFCFA/),
    ).toBeInTheDocument();
    expect(
      within(within(panel).getByText(nom('ONDOA Jean')).closest('tr')!).getByText('Aucun paiement'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Autorisés (2)' }));
    expect(await within(screen.getByRole('tabpanel')).findByText(nom('ABENA Jean'))).toBeInTheDocument();
  });

  it('filters by semester and speciality; the list follows the address', async () => {
    const calls = render({});
    await screen.findByRole('tab', { name: 'Autorisés (2)' });
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Niveau' })).getByRole('radio', { name: 'L2' }));
    // First formation of the level, by speciality or filiere code.
    await waitFor(() =>
      expect(requested(calls, '/autorisations').at(-1)?.searchParams.get('formation')).toBe(L2CCA.id),
    );
    fireEvent.click(screen.getByRole('textbox', { name: 'Spécialité' }));
    fireEvent.click(await screen.findByRole('option', { name: 'SEG – Sciences économiques et gestion', hidden: true }));
    await waitFor(() => expect(requested(calls, '/autorisations').at(-1)?.searchParams.get('formation')).toBe(L2.id));
    fireEvent.click(screen.getByRole('radio', { name: 'Semestre 2' }));
    await waitFor(() =>
      expect(requested(calls, '/autorisations').at(-1)?.searchParams.toString()).toBe(
        `annee=${ANNEE.id}&semestre=2&formation=${L2.id}`,
      ),
    );
    expect(await screen.findByText('Aucun étudiant autorisé à composer')).toBeInTheDocument();
    // Empty list: the export is shown disabled, with its reason.
    expect(screen.getByRole('button', { name: /Exporter Excel/ })).toBeDisabled();
  });

  it('exports the lists to Excel (F-15 L), with the filters of the screen', async () => {
    const calls = render({}, { 'GET /autorisations/export.xlsx': 'xlsx' });
    await screen.findByRole('tab', { name: 'Autorisés (2)' });
    fireEvent.click(screen.getByRole('button', { name: /Exporter Excel/ }));
    await waitFor(() => expect(requested(calls, '/autorisations/export.xlsx')).toHaveLength(1));
    expect(Object.fromEntries(requested(calls, '/autorisations/export.xlsx')[0]!.searchParams)).toEqual({
      annee: ANNEE.id,
      semestre: '1',
      formation: L1.id,
    });
  });

  it('a row opens the student with a link to his situation (F-14)', async () => {
    render({ 'F-14': 'L' });
    await screen.findByRole('tab', { name: 'Autorisés (2)' });
    fireEvent.click(screen.getByText(nom('EKANI Jean')));
    const dialog = await dialogue('25EM0130A — EKANI Jean');
    expect(within(dialog).getByText(/N° DEC-2026-084 jusqu'au 31\/01\/2027/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: "Ouvrir la situation de l'étudiant" })).toHaveAttribute(
      'href',
      `/inscriptions/${id(203)}`,
    );
  });
});
