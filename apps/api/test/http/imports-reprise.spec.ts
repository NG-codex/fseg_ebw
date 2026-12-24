// É-05 : reprise du passé (DA-83). Fichier « Acquis et dettes » : une matière NV devient une dette d'un passage
// conditionnel (RG-22) ; fichier « Arriérés » : une année passée impayée devient l'arriéré de l'étudiant (RG-42), que
// l'écran des inscriptions encaisse. Modèles remplis tels que téléchargés. Jeu d'essai isolé (examens-fixture.ts).
import type { NestExpressApplication } from '@nestjs/platform-express';
import ExcelJS from 'exceljs';
import request from 'supertest';
import type { Prisma, PrismaClient } from '../../src/generated/prisma/client.js';
import { JEU_REGLES_PAR_DEFAUT } from '../../src/seed/jeu-regles-defaut.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
let anneeDue = '';
let conditionnel = { id: '', matricule: '' };
const c: Record<string, string> = {};
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  let auteur = '';
  for (const [nom, profils] of Object.entries({ gs: ['GS'], re: ['RE'], ose: ['OSE'] })) {
    const id = await preparerCompte(db, `ir.${nom}`, { profils });
    auteur ||= id;
    c[nom] = await connecter(app, `ir.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  const matricule = `${jeu.inconnu}IR`;
  const e = await db.etudiant.create({
    data: {
      matricule,
      noms: 'REPRISE',
      prenoms: 'Essai',
      dateNaissance: new Date('2003-01-01'),
      lieuNaissance: 'Ebolowa',
      sexe: 'F',
      nationalite: 'Camerounaise',
      origine: 'IMPORT',
      inscriptions: {
        create: { formationId: jeu.formationL3, anneeLibelle: jeu.libelle, statut: 'PASSAGE_CONDITIONNEL' },
      },
    },
    include: { inscriptions: true },
  });
  conditionnel = { id: e.inscriptions[0]!.id, matricule };
  // Année antérieure à celle du jeu, close, avec la même formation L1.
  anneeDue = jeu.libelle.replace('EX-', 'AV-');
  const l1 = await db.formation.findUniqueOrThrow({ where: { id: jeu.formationL1 } });
  await db.anneeAcademique.create({
    data: {
      libelle: anneeDue,
      dateDebut: new Date('2000-10-01'),
      dateFin: new Date('2001-09-30'),
      statut: 'CLOTUREE',
      formations: { create: { niveauId: l1.niveauId, filiereId: l1.filiereId } },
      jeuxRegles: {
        create: {
          version: 1,
          parametres: JEU_REGLES_PAR_DEFAUT as unknown as Prisma.InputJsonValue,
          dateEffet: new Date('2000-10-01'),
          creeParId: auteur,
          valideParId: auteur,
          statut: 'VALIDE',
        },
      },
    },
  });
}, 120_000);
afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

// Modèle téléchargé, rempli sous ses propres en-têtes, puis déposé.
async function remplir(type: string, lignes: (string | number | null)[][], langue = 'fr'): Promise<Buffer> {
  const r = await http()
    .get(`/api/v1/imports/modeles/${type}`)
    .set('Cookie', c.gs!)
    .set('Accept-Language', langue)
    .buffer(true)
    .parse((res, cb) => {
      const morceaux: Buffer[] = [];
      res.on('data', (d: Buffer) => morceaux.push(d));
      res.on('end', () => cb(null, Buffer.concat(morceaux)));
    })
    .expect(200);
  const classeur = new ExcelJS.Workbook();
  await classeur.xlsx.load(r.body as unknown as ArrayBuffer);
  expect(classeur.worksheets).toHaveLength(2); // saisie, mode d'emploi
  lignes.forEach((l, i) => l.forEach((v, j) => (classeur.worksheets[0]!.getCell(i + 2, j + 1).value = v)));
  return Buffer.from(await classeur.xlsx.writeBuffer());
}
const deposer = (type: string, contenu: Buffer, compte = 'gs') =>
  http()
    .post('/api/v1/imports')
    .set('Cookie', c[compte]!)
    .field('type', type)
    .field('annee', jeu.anneeId)
    .attach('fichier', contenu, 'reprise.xlsx');
const poster = (chemin: string, compte = 'gs', corps: object = {}) =>
  http().post(`/api/v1${chemin}`).set('Cookie', c[compte]!).send(corps);

describe('acquis et dettes d’un PV (DA-83)', () => {
  it('V : acquis ; NV : dette du passage conditionnel, reprise du redoublant, refus d’un nouveau', async () => {
    const { E1, E3 } = jeu.e;
    const ligne = (matricule: string, code: string, note: number | null, resultat: string) => [
      matricule,
      null,
      '2000-2001',
      'MATIERE',
      code,
      note,
      resultat,
      null,
      null,
      'PV-2001-L1',
    ];
    const lot = await deposer(
      'ACQUIS_HISTORIQUES',
      await remplir('ACQUIS_HISTORIQUES', [
        ligne(conditionnel.matricule, 'MA1', 7.5, 'NV'),
        ligne(conditionnel.matricule, 'MS2', 13, 'V'),
        ligne(E3.matricule, 'MCOM', 6, 'NV'),
        ligne(E1.matricule, 'MA1', 6, 'NV'),
      ]),
    ).expect(201);
    expect(lot.body).toMatchObject({ manquants: [], lignes: 4, acceptees: 3, rejetees: 1 });
    expect(lot.body.details[2].avertissements[0]).toContain('MCOM');
    expect(lot.body.details[3].motifs[0]).toContain('passage conditionnel');
    expect(await db.ligneProgramme.count({ where: { inscriptionId: conditionnel.id } })).toBe(0); // aperçu seul

    await poster(`/imports/${lot.body.id}/executer`).expect(200);
    const dettes = await db.ligneProgramme.findMany({
      where: { inscriptionId: conditionnel.id },
      include: { matiere: true },
    });
    expect(dettes).toEqual([
      expect.objectContaining({
        type: 'DETTE',
        referencePv: 'PV-2001-L1',
        matiere: expect.objectContaining({ code: 'MA1' }),
      }),
    ]);
    const journal = await db.journalAudit.findFirstOrThrow({
      where: { action: 'PROGRAMME_DETTE_AJOUTEE', objetId: dettes[0]!.id },
    });
    expect(journal.nouvelleValeur).toMatchObject({ matiere: 'MA1', lotImportId: lot.body.id });
    expect(await db.acquis.count({ where: { etudiant: { matricule: conditionnel.matricule }, code: 'MS2' } })).toBe(1);
    expect(await db.acquis.count({ where: { etudiantId: E3.etudiantId } })).toBe(0);
  });

  it('un programme fait seulement de dettes ne se valide pas ; généré, il garde la dette', async () => {
    const programme = `/inscriptions/${conditionnel.id}/programme`;
    const refus = await poster(`${programme}/valider`, 're').expect(422);
    expect(refus.body.message).toContain('dettes');
    const p = await poster(`${programme}/generer`).expect(200);
    expect(p.body.lignes.map((l: { code: string; type: string }) => `${l.code} ${l.type}`).sort()).toEqual([
      'MA1 DETTE',
      'MB3 COURANTE',
      'MCOM COURANTE',
    ]);
    await poster(`${programme}/valider`, 're').expect(200);
  });
});

describe('arriérés (RG-42, DA-83)', () => {
  it('l’année passée devient un arriéré, encaissé par un reçu ordinaire', async () => {
    const { E1, E2, E4 } = jeu.e;
    const recu = `AR-${E1.matricule}`;
    const lot = await deposer(
      'ARRIERES',
      await remplir(
        'ARRIERES',
        [
          [E1.matricule, null, anneeDue, 'L1', 'SEG', 25000, null, 25000, recu, '10/10/2000'],
          [E2.matricule, null, anneeDue, 'L1', 'SEG', 50000],
          [E4.matricule, null, anneeDue, 'L1', 'SEG', 10000],
        ],
        'en',
      ),
    ).expect(201);
    expect(lot.body).toMatchObject({ type: 'ARRIERES', manquants: [], acceptees: 2, rejetees: 1 });
    expect(lot.body.details[0].apercu.arriere).toEqual({ anneeLibelle: anneeDue, paye: 25000, montantDu: 25000 });
    await poster(`/imports/${lot.body.id}/executer`).expect(200);

    const situation = async () =>
      (await http().get(`/api/v1/inscriptions/${E1.inscriptionId}`).set('Cookie', c.gs!).expect(200)).body;
    const avant = await situation();
    expect(avant.arrieres).toBe(25000);
    const passee = avant.historique.find((h: { annee: string }) => h.annee === anneeDue);
    expect(passee).toMatchObject({ paye: 25000, solde: 25000, montantsRecu: [25000] });
    expect(await db.journalAudit.count({ where: { action: 'INSCRIPTION_CREEE', objetId: passee.inscriptionId } })).toBe(
      1,
    );

    await poster(`/inscriptions/${passee.inscriptionId}/paiements`, 'gs', {
      nature: 'DROITS_UNIVERSITAIRES',
      tranche: 2,
      montant: 25000,
      numeroRecu: `${recu}-2`,
      banque: 'CCA Bank',
      datePaiement: '2001-11-10',
    }).expect(201);
    expect((await situation()).arrieres).toBe(0);
  });

  it('F-07 E exigé', async () => {
    await deposer('ARRIERES', Buffer.from('x'), 'ose').expect(403);
  });
});

describe('liste d’étudiants d’une année antérieure, déposée après celle de l’année en cours (É-05)', () => {
  it('ajoute l’inscription passée et complète la fiche sans remplacer une valeur plus récente', async () => {
    const matricule = `20EM${String(Date.now() % 10000).padStart(4, '0')}R`;
    await db.etudiant.deleteMany({ where: { matricule, inscriptions: { none: {} } } });
    const e = await db.etudiant.create({
      data: {
        matricule,
        noms: 'APRES',
        prenoms: 'Coup',
        dateNaissance: new Date('2002-02-02'),
        lieuNaissance: 'Kribi',
        sexe: 'M',
        nationalite: 'Camerounaise',
        telephone: '699000002',
        origine: 'IMPORT',
        inscriptions: { create: { formationId: jeu.formationL3, anneeLibelle: jeu.libelle } },
      },
    });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Étudiants');
    ws.addRow(['MATRICULE', 'NOMS', 'PRÉNOMS', 'DATE DE NAISSANCE', 'LIEU DE NAISSANCE', 'SEXE', 'NATIONALITÉ']);
    ws.addRow([matricule, 'APRES', 'Coup', '02/02/2002', 'Kribi', 'M', 'Camerounaise']);
    [
      ['RÉGION', 'Sud'],
      ['TÉLÉPHONE', '699000001'],
      ['NIVEAU', 'L1'],
      ['SPÉCIALITÉ', 'SEG'],
      ['STATUT', 'NOUVEAU'],
    ].forEach(([titre, v], i) => {
      ws.getCell(1, 8 + i).value = titre!;
      ws.getCell(2, 8 + i).value = v!;
    });
    const passee = await db.anneeAcademique.findUniqueOrThrow({ where: { libelle: anneeDue } });
    const lot = await http()
      .post('/api/v1/imports')
      .set('Cookie', c.gs!)
      .field('type', 'ETUDIANTS')
      .field('annee', passee.id)
      .attach('fichier', Buffer.from(await wb.xlsx.writeBuffer()), 'annee-passee.xlsx')
      .expect(201);
    expect(lot.body).toMatchObject({ manquants: [], acceptees: 1, rejetees: 0 });
    await poster(`/imports/${lot.body.id}/executer`).expect(200);
    const apres = await db.etudiant.findUniqueOrThrow({ where: { id: e.id }, include: { inscriptions: true } });
    expect(apres).toMatchObject({ telephone: '699000002', region: 'Sud' });
    expect(apres.inscriptions.map((i) => i.anneeLibelle).sort()).toEqual([anneeDue, jeu.libelle].sort());
  });
});
