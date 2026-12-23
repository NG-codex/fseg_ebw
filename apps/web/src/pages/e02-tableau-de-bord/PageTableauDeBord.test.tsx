import type { AQuiLeTour, EpreuveCircuit, TableauDeBord } from '@fseg/contrats';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { lienEtape, profilsAttendus } from './circuit';
import { lienCarte, menuCarte } from './liensCartes';
import { semaineDeLAnnee } from '../../components/calendrierAnnee';
import { PageTableauDeBord } from './PageTableauDeBord';

const tableau = (partiel: Partial<TableauDeBord>): TableauDeBord => ({
  utilisateur: { nom: 'NDONGO', prenoms: 'Martin' },
  profils: [{ code: 'RE', libelle: 'Responsable des examens' }],
  annee: { id: 'a1', libelle: '2026-2027' },
  cartes: [],
  sessions: [],
  indicateurs: null,
  aQuiLeTour: null,
  ...partiel,
});

// "Whose turn": the roles the server sends from habilitations.yaml, and exam papers at a given step.
const ROLES: AQuiLeTour['roles'] = [
  {
    fonction: 'F-20',
    niveau: 'E',
    profils: [{ code: 'OSE', libelle: 'Opérateur des en-têtes', libelleEn: 'Script header operator' }],
  },
  {
    fonction: 'F-23',
    niveau: 'E',
    profils: [{ code: 'OSN', libelle: 'Opérateur des notes', libelleEn: 'Exam mark entry operator' }],
  },
  {
    fonction: 'F-25',
    niveau: 'V',
    profils: [{ code: 'RE', libelle: 'Responsable des examens', libelleEn: 'Head of examinations' }],
  },
];
const epreuve = (e: Partial<EpreuveCircuit>): EpreuveCircuit => ({
  epreuveId: 'e1',
  sessionId: 's1',
  semestre: 1,
  type: 'NORMALE',
  code: 'MCOM',
  intitule: 'Comptabilité',
  intituleEn: 'Accounting',
  etape: 'NOTES',
  renvoi: false,
  attendu: { fonction: 'F-23', niveau: 'E' },
  pourMoi: true,
  ...e,
});

describe('É-02 Dashboard', () => {
  it('shows each card with its count, its plural label, its screen and a link with its filters', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-25': ['V', 'L'] }, { nom: 'NDONGO', prenoms: 'Martin' }),
      'GET /tableau-de-bord': tableau({
        cartes: [
          {
            code: 'EPREUVES_A_CONTROLER',
            compteur: 6,
            ecran: 'E-12',
            filtres: { session: 's1' },
            details: [],
            complements: {},
          },
          { code: 'NOTES_TD_A_VALIDER', compteur: 1, ecran: 'E-09', filtres: {}, details: [], complements: {} },
        ],
      }),
    });
    renderWithProviders(<PageTableauDeBord />);

    const controle = (await screen.findByText('épreuves à contrôler')).closest('li')!;
    expect(within(controle).getByText('6')).toBeInTheDocument();
    expect(within(controle).getByText("Contrôle et levée d'anonymat")).toBeInTheDocument();
    expect(within(controle).getByRole('link')).toHaveAttribute('href', '/evaluations/controle?session=s1');
    const td = screen.getByText('note de TD à valider').closest('li')!;
    expect(within(td).getByRole('link')).toHaveAttribute('href', '/evaluations/td');
    expect(screen.getByText('2 sujets')).toBeInTheDocument();
  });

  it('says that nothing is pending when the server sends no card (criterion 3)', async () => {
    mockApi({ 'GET /moi': testMoi({}), 'GET /tableau-de-bord': tableau({}) });
    renderWithProviders(<PageTableauDeBord />);
    expect(await screen.findByText('Rien en attente pour vous.')).toBeInTheDocument();
    expect(screen.getByText('Aucune session pour cette année.')).toBeInTheDocument();
    expect(screen.getByText('Aucune session en cours pour cette année.')).toBeInTheDocument();
  });

  it('shows the session the year is at, its next step, and each session with the step of its cycle', async () => {
    mockApi({
      'GET /moi': testMoi({}),
      'GET /tableau-de-bord': tableau({
        sessions: [
          { id: 's1', semestre: 1, type: 'NORMALE', etat: 'SAISIE', progression: 25 },
          { id: 's2', semestre: 1, type: 'RATTRAPAGE', etat: 'OUVERTE', progression: 0 },
        ],
      }),
    });
    renderWithProviders(<PageTableauDeBord />);
    expect(await screen.findByText('Session normale du semestre 1')).toBeInTheDocument();
    expect(screen.getByText('Étape suivante : Contrôlée')).toBeInTheDocument();
    expect(screen.getByText('Étape 2 sur 7 : Saisie')).toBeInTheDocument();
    expect(screen.getByText('Étape 1 sur 9 : Ouverte')).toBeInTheDocument();
  });

  it('opens the follow-up of a session with F-28 only, the route of `GET /sessions/{id}`', async () => {
    const sessions = [{ id: 's1', semestre: 1, type: 'NORMALE' as const, etat: 'SAISIE' as const, progression: 25 }];
    mockApi({ 'GET /moi': testMoi({ 'F-76': ['L'] }), 'GET /tableau-de-bord': tableau({ sessions }) });
    const { unmount } = renderWithProviders(<PageTableauDeBord />);
    expect(await screen.findByText('Session normale du semestre 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ouvrir' })).not.toBeInTheDocument();
    unmount();
    mockApi({ 'GET /moi': testMoi({ 'F-28': ['L'] }), 'GET /tableau-de-bord': tableau({ sessions }) });
    renderWithProviders(<PageTableauDeBord />);
    expect(await screen.findByRole('button', { name: 'Ouvrir' })).toBeInTheDocument();
  });

  it('shows the payments of each semester with the key figures right (F-47)', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-47': ['L'] }),
      'GET /tableau-de-bord': tableau({ indicateurs: { inscrits: 200, payantsS1: 150, payantsS2: 100 } }),
    });
    renderWithProviders(<PageTableauDeBord />);
    expect(await screen.findByText('150 payants, 75 %')).toBeInTheDocument();
    expect(screen.getByText('100 payants, 50 %')).toBeInTheDocument();
    expect(screen.getByText("50 inscrits n'ont pas payé le semestre 1.")).toBeInTheDocument();
  });
});

describe('É-02 whose turn in the exam circuit (DA-72)', () => {
  it('leads the page with the papers waiting for the account, the step and the role spelt out, and a link', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-23': ['E', 'L'] }),
      'GET /tableau-de-bord': tableau({
        aQuiLeTour: {
          epreuves: [
            epreuve({ renvoi: true }),
            epreuve({
              epreuveId: 'e2',
              code: 'MECO',
              intitule: 'Économie',
              etape: 'EN_TETES',
              attendu: { fonction: 'F-20', niveau: 'E' },
              pourMoi: false,
            }),
          ],
          roles: ROLES,
        },
      }),
    });
    renderWithProviders(<PageTableauDeBord />);

    const titre = await screen.findByRole('heading', { name: /À qui le tour/ });
    expect(within(titre).getByText('1 épreuve pour vous')).toBeInTheDocument();
    // In the lead: before "To do".
    const aFaire = screen.getByRole('heading', { name: /À faire/ });
    expect(titre.compareDocumentPosition(aFaire) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const mienne = screen.getByRole('link', {
      name: 'Ouvrir : MCOM - Comptabilité, En attente des notes - Opérateur des notes (OSN)',
    });
    expect(mienne).toHaveAttribute('href', '/sessions/s1/epreuves/e1/notes');
    expect(within(mienne).getByText('Session normale, semestre 1')).toBeInTheDocument();
    expect(within(mienne).getByText('Renvoyée en saisie')).toBeInTheDocument();

    // The others stay folded, without a link.
    expect(screen.queryByText('MECO - Économie')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: "Voir l'autre épreuve en cours (1)" }));
    const autre = screen.getByText('MECO - Économie').closest('li')!;
    expect(within(autre).getByText('En attente des en-têtes - Opérateur des en-têtes (OSE)')).toBeInTheDocument();
    expect(within(autre).queryByRole('link')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: "Masquer l'autre épreuve en cours" }));
    expect(screen.queryByText('MECO - Économie')).not.toBeInTheDocument();
  });

  it('follows "To do" when nothing waits for the account, and says so', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-25': ['V', 'L'] }),
      'GET /tableau-de-bord': tableau({
        aQuiLeTour: {
          epreuves: [epreuve({ pourMoi: false }), epreuve({ epreuveId: 'e2', pourMoi: false })],
          roles: ROLES,
        },
      }),
    });
    renderWithProviders(<PageTableauDeBord />);
    const titre = await screen.findByRole('heading', { name: /À qui le tour/ });
    expect(within(titre).getByText('2 épreuves en cours')).toBeInTheDocument();
    const aFaire = screen.getByRole('heading', { name: /À faire/ });
    expect(titre.compareDocumentPosition(aFaire) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(screen.getByText("Aucune épreuve ne vous attend pour l'instant.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voir les autres épreuves en cours (2)' }));
    expect(screen.getAllByText('En attente des notes - Opérateur des notes (OSN)')).toHaveLength(2);
  });

  it('says when no paper is in progress, and shows nothing to an account without a right of the circuit', async () => {
    mockApi({
      'GET /moi': testMoi({}),
      'GET /tableau-de-bord': tableau({ aQuiLeTour: { epreuves: [], roles: ROLES } }),
    });
    const { unmount } = renderWithProviders(<PageTableauDeBord />);
    expect(await screen.findByText('Aucune épreuve en cours dans les sessions ouvertes.')).toBeInTheDocument();
    unmount();
    mockApi({ 'GET /moi': testMoi({}), 'GET /tableau-de-bord': tableau({}) });
    renderWithProviders(<PageTableauDeBord />);
    expect(await screen.findByText('Rien en attente pour vous.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /À qui le tour/ })).not.toBeInTheDocument();
  });

  it('links each step to the screen that moves it on, and names a right that no profile holds', async () => {
    const e = { sessionId: 's1', epreuveId: 'e1' };
    expect(lienEtape({ ...e, etape: 'EMARGES' })).toBe('/sessions/s1/epreuves/e1/anonymats');
    expect(lienEtape({ ...e, etape: 'EN_TETES' })).toBe('/sessions/s1/epreuves/e1/anonymats');
    expect(lienEtape({ ...e, etape: 'NOTES' })).toBe('/sessions/s1/epreuves/e1/notes');
    expect(lienEtape({ ...e, etape: 'CONTROLE' })).toBe('/sessions/s1/controle');
    expect(lienEtape({ ...e, etape: 'LEVEE' })).toBe('/sessions/s1/controle');
    expect(profilsAttendus({ fonction: 'F-25', niveau: 'V' }, ROLES)).toEqual(['Responsable des examens (RE)']);
    expect(profilsAttendus({ fonction: 'F-26', niveau: 'E' }, ROLES)).toEqual([]);

    mockApi({
      'GET /moi': testMoi({ 'F-26': ['E', 'L'] }),
      'GET /tableau-de-bord': tableau({
        aQuiLeTour: {
          epreuves: [epreuve({ etape: 'LEVEE', attendu: { fonction: 'F-26', niveau: 'E' } })],
          roles: ROLES,
        },
      }),
    });
    renderWithProviders(<PageTableauDeBord />);
    expect(await screen.findByText("En attente de la levée d'anonymat - droit F-26 (E)")).toBeInTheDocument();
  });
});

describe('É-02 card links', () => {
  it('has no link for a screen without an address of its own, but still names it', () => {
    expect(lienCarte({ ecran: 'E-22', filtres: {} })).toBeNull();
    expect(menuCarte({ ecran: 'E-22' })).toBe('menu.parcours');
  });

  it('names the entries of the menu where each card is handled (imports, moratoria, permission lists)', () => {
    expect(menuCarte({ ecran: 'E-05' })).toBe('menu.imports');
    expect(menuCarte({ ecran: 'E-25' })).toBe('menu.moratoires');
    expect(menuCarte({ ecran: 'E-08' })).toBe('menu.autorisations');
    expect(lienCarte({ ecran: 'E-08', filtres: {} })).toBe('/inscriptions/autorisations');
    expect(lienCarte({ ecran: 'E-25', filtres: { statut: 'EN_ATTENTE' } })).toBe(
      '/inscriptions/moratoires?statut=EN_ATTENTE',
    );
  });
});

describe('É-02 week of the academic year', () => {
  it('counts the weeks from the start date of the year, and none outside it', () => {
    expect(semaineDeLAnnee('2026-10-01', '2027-09-30', new Date('2026-10-01T10:00:00'))).toBe(1);
    expect(semaineDeLAnnee('2026-10-01', '2027-09-30', new Date('2026-12-15T10:00:00'))).toBe(11);
    expect(semaineDeLAnnee('2026-10-01', '2027-09-30', new Date('2026-09-01T10:00:00'))).toBeNull();
  });
});
