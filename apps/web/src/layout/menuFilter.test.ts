import { describe, expect, it } from 'vitest';
import type { MenuEntry } from './menu';
import { activeKey, sectionsMenu, visibleMenu } from './menuFilter';

describe('Side menu filtered by rights and delivered phase (V00)', () => {
  it('shows only the entries on which the account has at least one right', () => {
    const keys = visibleMenu({ 'F-23': ['E'], 'F-24': ['E'] }, 1).map((e) => e.key);
    expect(keys).toEqual(['tableauDeBord', 'evaluations']);
    expect(visibleMenu({ 'F-23': ['E'] }, 1)[1]?.children?.map((e) => e.key)).toEqual(['saisieNotes']);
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
    const menu = visibleMenu({ 'F-16': ['E'], 'F-23': ['E'], 'F-27': ['E'], 'F-29': ['L'], 'F-09': ['L'] }, 1);
    expect(activeKey(menu, '/')).toBe('tableauDeBord');
    expect(activeKey(menu, '/sessions/abc')).toBe('sessions');
    expect(activeKey(menu, '/sessions/abc/resultats')).toBe('resultats');
    expect(activeKey(menu, '/sessions/abc/epreuves/def/notes')).toBe('saisieNotes');
    expect(activeKey(menu, '/imports/nouveau')).toBe('etudiants');
    expect(activeKey(menu, '/inconnu')).toBeUndefined();
    expect(activeKey(menu, '/evaluations/td')).toBe('notesTd');
  });
});

describe('Side menu headings (v3)', () => {
  it('groups the entries under Scolarité, Examens and the headings of the grouped entries', () => {
    const droits = {
      'F-08': ['L' as const],
      'F-11': ['E' as const],
      'F-23': ['E' as const],
      'F-29': ['L' as const],
      'F-05': ['E' as const],
      'F-57': ['L' as const],
    };
    const sections = sectionsMenu(visibleMenu(droits, 1)).map((s) => ({
      titre: s.titre,
      entrees: s.entrees.map((e) => e.key),
    }));
    expect(sections).toEqual([
      { titre: undefined, entrees: ['tableauDeBord'] },
      { titre: 'menu.sections.scolarite', entrees: ['etudiants', 'inscriptions'] },
      { titre: 'menu.sections.examens', entrees: ['evaluations', 'resultats'] },
      { titre: 'menu.parametrage', entrees: ['etablissement', 'regles'] },
    ]);
  });
});
