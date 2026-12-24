import { describe, expect, it } from 'vitest';
import habilitations from '../../../../docs/habilitations.yaml?raw';
import type { Droits } from '../droits/droits';
import { MENU, type MenuEntry } from './menu';
import { activeKey, sectionsMenu, visibleMenu } from './menuFilter';

describe('Side menu filtered by rights and delivered phase (V00)', () => {
  it('shows only the entries on which the account has at least one right', () => {
    const keys = visibleMenu({ 'F-23': ['E'], 'F-24': ['E'] }, 1).map((e) => e.key);
    // F-23 also files correction requests on exam marks (RG-57, É-30).
    expect(keys).toEqual(['tableauDeBord', 'saisieNotes', 'demandesCorrection']);
  });

  it('lists the sessions with F-76 only: a teacher (F-31, F-29) does not see them', () => {
    const enseignant = visibleMenu({ 'F-29': ['L'], 'F-31': ['L'], 'F-43': ['L'] }, 1).map((e) => e.key);
    // F-43 L also opens the summary board lists (RG-44, DA-75).
    expect(enseignant).toEqual(['tableauDeBord', 'resultats', 'jurys', 'editions']);
    expect(visibleMenu({ 'F-76': ['L'] }, 1).map((e) => e.key)).toEqual(['tableauDeBord', 'sessions']);
  });

  it('gives the permission lists and the moratoria their own entries (F-15, F-61)', () => {
    // An account with F-15 only (header operator) no longer reaches « Inscriptions et paiements » (F-11 to F-14).
    expect(visibleMenu({ 'F-15': ['L'] }, 1).map((e) => e.key)).toEqual(['tableauDeBord', 'autorisations']);
    expect(visibleMenu({ 'F-61': ['L'] }, 1).map((e) => e.key)).toEqual(['tableauDeBord', 'moratoires']);
    expect(visibleMenu({ 'F-58': ['L'] }, 1).map((e) => e.key)).toEqual(['tableauDeBord', 'parcours']);
  });

  it('lists the imports under the settings (F-06, F-07, F-17, F-71)', () => {
    const parametrage = visibleMenu({ 'F-17': ['E'] }, 1).find((e) => e.key === 'parametrage');
    expect(parametrage?.children?.map((e) => e.key)).toEqual(['imports']);
    expect(parametrage?.path).toBe('/imports');
  });

  it('opens a grouped entry on its first allowed sub-entry', () => {
    const parametrage = visibleMenu({ 'F-05': ['E', 'L'] }, 1).find((e) => e.key === 'parametrage');
    expect(parametrage?.path).toBe('/parametrage/regles');
  });

  it('hides the screens of a phase not yet delivered', () => {
    const menu: MenuEntry[] = [
      { key: 'tableauDeBord', path: '/', phase: 1, fonctions: [] },
      { key: 'requetes', path: '/requetes', phase: 3, fonctions: ['F-37'] },
      {
        key: 'evaluations',
        path: '/evaluations/td',
        phase: 1,
        fonctions: [],
        children: [
          { key: 'notesTd', path: '/evaluations/td', phase: 1, fonctions: ['F-16'] },
          { key: 'jury', path: '/jury', phase: 3, fonctions: ['F-33'] },
        ],
      },
    ];
    const droits = { 'F-16': ['E' as const], 'F-33': ['V' as const], 'F-37': ['L' as const] };
    expect(visibleMenu(droits, 1, menu).map((e) => e.key)).toEqual(['tableauDeBord', 'evaluations']);
    expect(visibleMenu(droits, 1, menu)[1]?.children?.map((e) => e.key)).toEqual(['notesTd']);
    expect(visibleMenu(droits, 3, menu).map((e) => e.key)).toEqual(['tableauDeBord', 'requetes', 'evaluations']);
  });

  it('activates the most specific entry', () => {
    const menu = visibleMenu(
      {
        'F-07': ['E'],
        'F-09': ['L'],
        'F-14': ['L'],
        'F-15': ['L'],
        'F-16': ['E'],
        'F-23': ['E'],
        'F-29': ['L'],
        'F-61': ['L'],
        'F-76': ['E'],
      },
      1,
    );
    expect(activeKey(menu, '/')).toBe('tableauDeBord');
    expect(activeKey(menu, '/sessions/abc')).toBe('sessions');
    expect(activeKey(menu, '/sessions/abc/resultats')).toBe('resultats');
    expect(activeKey(menu, '/sessions/abc/epreuves/def/notes')).toBe('saisieNotes');
    expect(activeKey(menu, '/imports/nouveau')).toBe('imports');
    expect(activeKey(menu, '/inscriptions/autorisations')).toBe('autorisations');
    expect(activeKey(menu, '/inscriptions/moratoires')).toBe('moratoires');
    expect(activeKey(menu, '/inscriptions/abc')).toBe('inscriptions');
    expect(activeKey(menu, '/inconnu')).toBeUndefined();
    expect(activeKey(menu, '/evaluations/td')).toBe('notesTd');
  });
});

describe('Side menu headings (v3)', () => {
  it('groups the entries under Scolarité, Examens (flat, in the order of the cycle), Documents and the headings', () => {
    const droits = {
      'F-08': ['L' as const],
      'F-11': ['E' as const],
      'F-15': ['E' as const],
      'F-61': ['E' as const],
      'F-76': ['L' as const],
      'F-16': ['E' as const],
      'F-20': ['E' as const],
      'F-23': ['E' as const],
      'F-25': ['E' as const],
      'F-29': ['L' as const],
      'F-43': ['E' as const],
      'F-05': ['E' as const],
      'F-57': ['L' as const],
      'F-07': ['E' as const],
      'F-55': ['L' as const],
    };
    const sections = sectionsMenu(visibleMenu(droits, 1)).map((s) => ({
      titre: s.titre,
      entrees: s.entrees.map((e) => e.key),
    }));
    expect(sections).toEqual([
      { titre: undefined, entrees: ['tableauDeBord'] },
      { titre: 'menu.sections.scolarite', entrees: ['etudiants', 'inscriptions', 'autorisations', 'moratoires'] },
      {
        titre: 'menu.sections.examens',
        entrees: [
          'sessions',
          'notesTd',
          'entetes',
          'saisieNotes',
          'controle',
          'demandesCorrection',
          'resultats',
          'jurys',
        ],
      },
      { titre: 'menu.sections.documents', entrees: ['editions'] },
      { titre: 'menu.parametrage', entrees: ['etablissement', 'regles', 'imports'] },
      { titre: 'menu.administration', entrees: ['journal'] },
    ]);
  });

  it('lighter menu (DA-79): a read-only entry shows only when menuLecture names it, a working entry always', () => {
    const doyen: Droits = { 'F-76': ['L'], 'F-61': ['V', 'L'], 'F-58': ['L'], 'F-55': ['L'] };
    expect(visibleMenu(doyen, 1).map((e) => e.key)).toEqual([
      'tableauDeBord',
      'parcours',
      'moratoires',
      'sessions',
      'administration',
    ]);
    const allege = visibleMenu(doyen, 1, undefined, ['sessions']);
    expect(allege.map((e) => e.key)).toEqual(['tableauDeBord', 'moratoires', 'sessions']);
    const avecJournal = visibleMenu(doyen, 1, undefined, ['sessions', 'journal']).find(
      (e) => e.key === 'administration',
    );
    expect(avecJournal?.children?.map((e) => e.key)).toEqual(['journal']);
    // Registering a request (F-37 E) makes « Requêtes » a working screen, shown without menuLecture.
    expect(visibleMenu({ 'F-37': ['E', 'L'], 'F-39': ['L'] }, 1, undefined, []).map((e) => e.key)).toEqual([
      'tableauDeBord',
      'requetes',
    ]);
  });

  it('shows « Demandes de correction » to the registrar, who handles the curriculum and institution requests', () => {
    // Registrar: F-77 L (reads the requests), F-03 E and F-57 E (handles them, RG-57); menu_lecture without the entry.
    const scolarite: Droits = { 'F-77': ['L'], 'F-03': ['E', 'L'], 'F-57': ['E', 'L'], 'F-76': ['L'] };
    expect(visibleMenu(scolarite, 1, undefined, ['sessions']).map((e) => e.key)).toContain('demandesCorrection');
    // Read-only on the curriculum or the institution (teacher, faculty head reading É-21) is not a working screen.
    const lecture: Droits = { 'F-03': ['L'], 'F-57': ['L'] };
    expect(visibleMenu(lecture, 1, undefined, []).map((e) => e.key)).not.toContain('demandesCorrection');
  });

  it('every key of menu_lecture in docs/habilitations.yaml names an entry of the menu', () => {
    const bloc = habilitations.split(/^menu_lecture:\n/m)[1]?.split(/\n\S/)[0] ?? '';
    const cles = [...bloc.matchAll(/\[([^\]]*)\]/g)].flatMap((m) =>
      m[1]!
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
    );
    expect(cles.length).toBeGreaterThan(0);
    const connues = new Set(MENU.flatMap((e) => [e.key, ...(e.children ?? []).map((c) => c.key)]));
    expect(cles.filter((c) => !connues.has(c))).toEqual([]);
  });
});
