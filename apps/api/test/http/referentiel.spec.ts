// Référentiel des formations (listes déroulantes) : tout compte connecté, intitulés bilingues.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { CYCLES, NIVEAUX } from '../../src/seed/referentiel.js';
import { semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
let cookie = '';
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  db = clientAdmin();
  // Référentiel du jeu de données : la base de test ne reçoit que les migrations, et l'ordre des suites est libre.
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  await preparerCompte(db, 'test.ref.osn', { profils: ['OSN'] });
  cookie = await connecter(app, 'test.ref.osn');
}, 60_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('GET /referentiel/*', () => {
  it('connexion exigée', async () => {
    for (const l of ['cycles', 'niveaux', 'filieres', 'specialites'])
      await http().get(`/api/v1/referentiel/${l}`).expect(401);
  });

  it('cycles et niveaux du référentiel, niveaux par ordre, avec leur cycle', async () => {
    const cycles = (await http().get('/api/v1/referentiel/cycles').set('Cookie', cookie).expect(200)).body;
    for (const c of CYCLES) expect(cycles.map((x: { code: string }) => x.code)).toContain(c.code);
    const niveaux = (await http().get('/api/v1/referentiel/niveaux').set('Cookie', cookie).expect(200)).body as {
      code: string;
      ordre: number;
      cycle: string;
      libelleEn: string | null;
    }[];
    const ordres = niveaux.map((n) => n.ordre);
    expect(ordres).toEqual([...ordres].sort((a, b) => a - b));
    const premier = NIVEAUX[0]!;
    expect(niveaux.find((n) => n.code === premier.code)).toMatchObject({ cycle: premier.cycle });
    expect(Object.keys(niveaux[0]!).sort()).toEqual(['actif', 'code', 'cycle', 'id', 'libelle', 'libelleEn', 'ordre']);
  });

  it('filières et spécialités, chaque spécialité avec sa filière', async () => {
    const filieres = (await http().get('/api/v1/referentiel/filieres').set('Cookie', cookie).expect(200)).body as {
      code: string;
    }[];
    const specialites = (await http().get('/api/v1/referentiel/specialites').set('Cookie', cookie).expect(200))
      .body as { filiere: string }[];
    const codes = new Set(filieres.map((f) => f.code));
    expect(specialites.length).toBeGreaterThan(0);
    for (const s of specialites) expect(codes.has(s.filiere)).toBe(true);
  });
});
