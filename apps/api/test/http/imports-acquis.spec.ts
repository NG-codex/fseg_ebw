// É-05 assistant d'import, type ACQUIS_HISTORIQUES (I1-12, É-22, F-59, RG-26) : acquis repris de PV antérieurs,
// créés en attente de validation par le responsable des examens, comme la saisie à l'écran. Matricules propres au test.
import type { NestExpressApplication } from '@nestjs/platform-express';
import ExcelJS from 'exceljs';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
let gs = '';
let re = '';
let ose = '';
let etudiantId = '';
const MATRICULE = `AQ${Date.now().toString(36).toUpperCase()}`;
const http = () => request(app.getHttpServer());

async function classeur(lignes: (string | number | null)[][]): Promise<Buffer> {
  const c = new ExcelJS.Workbook();
  const f = c.addWorksheet('Acquis');
  f.addRow(['MATRICULE', "ANNÉE D'ACQUISITION", 'NIVEAU', 'CODE', 'NOTE RETENUE', 'CRÉDITS', 'RÉFÉRENCE DU PV']);
  lignes.forEach((l) => f.addRow(l));
  return Buffer.from(await c.xlsx.writeBuffer());
}

const deposer = (contenu: Buffer, cookie = gs) =>
  http()
    .post('/api/v1/imports')
    .set('Cookie', cookie)
    .field('type', 'ACQUIS_HISTORIQUES')
    .attach('fichier', contenu, 'acquis-historiques.xlsx');

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  await preparerCompte(db, 'test.gs', { profils: ['GS'] });
  await preparerCompte(db, 'test.re', { profils: ['RE'] });
  await preparerCompte(db, 'test.ose', { profils: ['OSE'] });
  gs = await connecter(app, 'test.gs');
  re = await connecter(app, 'test.re');
  ose = await connecter(app, 'test.ose');
  const e = await db.etudiant.create({
    data: {
      matricule: MATRICULE,
      noms: 'HISTORIQUE',
      prenoms: 'Essai',
      dateNaissance: new Date('2003-01-01'),
      lieuNaissance: 'Ebolowa',
      sexe: 'F',
      nationalite: 'Camerounaise',
      origine: 'IMPORT',
    },
  });
  etudiantId = e.id;
  const auteur = await db.utilisateur.findFirstOrThrow({ where: { identifiant: 'test.gs' } });
  await db.acquis.create({
    data: {
      etudiantId,
      niveau: 'UE',
      code: 'UE901',
      anneeLibelle: '2023-2024',
      origine: 'HISTORIQUE',
      referencePv: 'PV-ANCIEN',
      creeParId: auteur.id,
    },
  });
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('É-05 import des acquis historiques (I1-12)', () => {
  it('aperçu sans écriture, import des lignes acceptées en attente de validation, validation par RE', async () => {
    const r = await deposer(
      await classeur([
        [MATRICULE, '2024-2025', 'MATIERE', 'ECO901', '12,5', 4, 'PV-2025-L1-07'],
        [MATRICULE, '2023-2024', 'UE', 'UE901', 11, 6, 'PV-2024-L1-03'], // acquis déjà présent
        ['ZZ0000000', '2024-2025', 'UE', 'UE902', 10, 6, 'PV-2025-L1-07'], // matricule inconnu
      ]),
    ).expect(201);
    expect(r.body).toMatchObject({
      type: 'ACQUIS_HISTORIQUES',
      statut: 'ANALYSE',
      lignes: 3,
      acceptees: 1,
      rejetees: 2,
    });
    expect(r.body.details[0].apercu.acquis).toMatchObject({ niveau: 'MATIERE', code: 'ECO901', noteFinale: '12.5' });
    expect(r.body.details[1].motifs[0]).toContain('UE901');
    expect(await db.acquis.count({ where: { etudiantId, code: 'ECO901' } })).toBe(0);

    const x = await http().post(`/api/v1/imports/${r.body.id}/executer`).set('Cookie', gs).expect(200);
    expect(x.body).toMatchObject({ statut: 'VALIDE', acceptees: 1, rejetees: 2 });
    const cree = await db.acquis.findFirstOrThrow({ where: { etudiantId, code: 'ECO901' } });
    expect(cree).toMatchObject({
      origine: 'HISTORIQUE',
      valideParId: null,
      annule: false,
      referencePv: 'PV-2025-L1-07',
    });
    expect(cree.noteFinale?.toFixed(2)).toBe('12.50');
    const journal = await db.journalAudit.findFirst({ where: { action: 'ACQUIS_HISTORIQUE_SAISI', objetId: cree.id } });
    expect(journal).not.toBeNull();

    // Validation comme pour la saisie à l'écran : pas par la scolarité (F-59 E seulement), par le responsable des examens.
    await http().post(`/api/v1/acquis/${cree.id}/valider`).set('Cookie', gs).expect(403);
    const v = await http().post(`/api/v1/acquis/${cree.id}/valider`).set('Cookie', re).expect(200);
    expect(v.body).toMatchObject({ code: 'ECO901', valide: true, origine: 'HISTORIQUE' });
  });

  it('validation groupée par PV : RE seul, tous les acquis du PV, chacun journalisé ; PV déjà validé refusé', async () => {
    const pv = { anneeLibelle: '2024-2025', referencePv: `PV-GROUPE-${MATRICULE}` };
    const r = await deposer(
      await classeur([
        [MATRICULE, pv.anneeLibelle, 'UE', 'UE911', 12, 6, pv.referencePv],
        [MATRICULE, pv.anneeLibelle, 'MATIERE', 'ECO912', 11, 3, pv.referencePv],
      ]),
    ).expect(201);
    await http().post(`/api/v1/imports/${r.body.id}/executer`).set('Cookie', gs).expect(200);

    await http().get('/api/v1/acquis/a-valider').set('Cookie', ose).expect(403);
    const attente = await http().get('/api/v1/acquis/a-valider').set('Cookie', re).expect(200);
    expect(attente.body).toContainEqual({ ...pv, acquis: 2, etudiants: 1 });

    await http().post('/api/v1/acquis/valider').set('Cookie', gs).send(pv).expect(403);
    const v = await http().post('/api/v1/acquis/valider').set('Cookie', re).send(pv).expect(200);
    expect(v.body).toEqual({ ...pv, acquis: 2, etudiants: 1 });
    const valides = await db.acquis.findMany({ where: { etudiantId, referencePv: pv.referencePv } });
    expect(valides.every((a) => a.valideParId)).toBe(true);
    expect(
      await db.journalAudit.count({
        where: { action: 'ACQUIS_VALIDE', objetId: { in: valides.map((a) => a.id) } },
      }),
    ).toBe(2);
    await http().post('/api/v1/acquis/valider').set('Cookie', re).send(pv).expect(409);
  });

  it('modèle téléchargeable (F-59) ; un profil sans F-59 E ne dépose pas (403)', async () => {
    const m = await http()
      .get('/api/v1/imports/modeles/ACQUIS_HISTORIQUES')
      .set('Cookie', gs)
      .buffer(true)
      .parse((res, cb) => {
        const morceaux: Buffer[] = [];
        res.on('data', (d: Buffer) => morceaux.push(d));
        res.on('end', () => cb(null, Buffer.concat(morceaux)));
      })
      .expect(200);
    const c = new ExcelJS.Workbook();
    await c.xlsx.load(m.body as unknown as ArrayBuffer);
    expect(c.worksheets[0]!.getRow(1).getCell(1).value).toBe('MATRICULE');
    await deposer(await classeur([[MATRICULE, '2024-2025', 'UE', 'UE903', 10, 6, 'PV-1']]), ose).expect(403);
    await http().get('/api/v1/imports/modeles/ACQUIS_HISTORIQUES').set('Cookie', ose).expect(403);
  });
});
