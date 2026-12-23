// PV de synthèse (I3-05, W-09) : conditions d'édition (sessions délibérées) et bilan des crédits du PV semestriel.
import { Decimal } from '@fseg/calcul';
import { manquesSessions, repartitionCredits } from './pv-synthese.service.js';

const libelle = (type: string) => (type === 'NORMALE' ? 'Session normale' : 'Session de rattrapage');
const session = (semestre: number, type: string, etat: string, calculee = true) => ({
  semestre,
  type,
  etat,
  executions: calculee ? [{}] : [],
});

describe('manquesSessions (W-09 étape 1 : sessions des semestres délibérées)', () => {
  it('rien ne manque quand la session normale et le rattrapage de chaque semestre sont délibérés ou publiés', () => {
    const sessions = [
      session(1, 'NORMALE', 'VERROUILLEE'),
      session(1, 'RATTRAPAGE', 'PUBLIEE'),
      session(2, 'NORMALE', 'DELIBEREE'),
    ];
    expect(manquesSessions(sessions, [1, 2], libelle)).toEqual([]);
  });

  it('session normale absente, session calculée non délibérée, session délibérée sans calcul', () => {
    const sessions = [
      session(1, 'NORMALE', 'DELIBEREE'),
      session(1, 'RATTRAPAGE', 'CALCULEE'),
      session(2, 'RATTRAPAGE', 'DELIBEREE', false),
    ];
    expect(manquesSessions(sessions, [1, 2], libelle)).toEqual([
      { code: 'S1', intitule: 'Session de rattrapage', motif: 'SESSION_NON_DELIBEREE' },
      { code: 'S2', intitule: 'Session normale', motif: 'SESSION_ABSENTE' },
      { code: 'S2', intitule: 'Session de rattrapage', motif: 'SESSION_NON_DELIBEREE' },
    ]);
  });

  it('PV semestriel : seul le semestre demandé compte', () => {
    const sessions = [session(1, 'NORMALE', 'PUBLIEE'), session(2, 'NORMALE', 'OUVERTE')];
    expect(manquesSessions(sessions, [1], libelle)).toEqual([]);
    expect(manquesSessions(sessions, [2], libelle)).toEqual([
      { code: 'S2', intitule: 'Session normale', motif: 'SESSION_NON_DELIBEREE' },
    ]);
  });
});

describe('repartitionCredits (bilan du PV semestriel, maquette PV-semestriel)', () => {
  it('tranches 100 %, 80 à 99 %, 50 à 79 %, moins de 50 % et taux moyen à une décimale', () => {
    const r = repartitionCredits(
      ['100', '83.3', '86.7', '16.7', '46.7', '50', null].map((v) => (v ? new Decimal(v) : null)),
    );
    expect(r).toMatchObject({ complets: 1, de80: 2, de50: 1, moins50: 2 });
    // (100 + 83,3 + 86,7 + 16,7 + 46,7 + 50) / 6 = 63,9
    expect(r.tauxMoyen?.toFixed(1)).toBe('63.9');
  });

  it('aucun étudiant : taux moyen non calculé', () => {
    expect(repartitionCredits([])).toEqual({ complets: 0, de80: 0, de50: 0, moins50: 0, tauxMoyen: null });
  });
});
