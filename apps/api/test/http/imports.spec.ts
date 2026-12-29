// É-05 assistant d'import, type ETUDIANTS (I1-07) : critères d'acceptation 1 à 5 sur un classeur construit ici,
// au format du modèle d'inscription v1.3 (RG-08). Les matricules 26EM90xxA sont propres à ce test.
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
let ose = '';
const http = () => request(app.getHttpServer());

const ENTETES = [
  'N°',
  'MATRICULE',
  'NOM(S) ET PRÉNOM(S)',
  'DATE DE NAISSANCE',
  'LIEU DE NAISSANCE',
  'SEXE',
  'NATIONALITÉ',
  'NIVEAU',
  'SPÉCIALITÉ',
  'D.U',
  'Reçu DU',
  'DATE',
  'PRÉINSC. / F. MÉD.',
  'Reçu PI / FM',
  'DATE',
  'MORATOIRE',
];
const matricule = (i: number) => `26EM${String(9000 + i).padStart(4, '0')}A`;

// 50 lignes : 47 valides, une date impossible (ligne 12), une spécialité inconnue (ligne 22), un matricule en double (ligne 32).
function lignes(nom = (i: number) => `TESTIMPORT${i} Paul`): (string | number | Date | null)[][] {
  return Array.from({ length: 50 }, (_, k) => {
    const i = k + 1;
    return [
      i,
      i === 30 ? matricule(29) : matricule(i),
      nom(i),
      i === 10 ? '31/02/2006' : '12/04/2006',
      'Ebolowa',
      i % 2 ? 'M' : 'F',
      'Camerounaise',
      'L1',
      i === 20 ? 'XYZ' : 'SEG',
      i <= 40 ? 25000 : null,
      i <= 40 ? `TI-DU-${i}` : null,
      i <= 40 ? '10/10/2026' : null,
      11000,
      `TI-PI-${i}`,
      '01/09/2026',
      i === 45 ? 'OUI' : null,
    ];
  });
}

async function classeur(donnees: (string | number | Date | null)[][]): Promise<Buffer> {
  const c = new ExcelJS.Workbook();
  const f = c.addWorksheet('Inscrits');
  f.addRow(['REGISTRE DES INSCRITS 2026-2027']); // titre au-dessus du tableau, ignoré
  f.addRow(ENTETES);
  donnees.forEach((l) => f.addRow(l));
  return Buffer.from(await c.xlsx.writeBuffer());
}

function deposer(contenu: Buffer, cookie = gs) {
  return http()
    .post('/api/v1/imports')
    .set('Cookie', cookie)
    .field('type', 'ETUDIANTS')
    .attach('fichier', contenu, 'inscrits-2026.xlsx');
}

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  await preparerCompte(db, 'test.gs', { profils: ['GS'] });
  await preparerCompte(db, 'test.ose', { profils: ['OSE'] });
  gs = await connecter(app, 'test.gs');
  ose = await connecter(app, 'test.ose');
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('É-05 import des étudiants (I1-07)', () => {
  it('critère 1 : 50 lignes dont 3 invalides → 47 acceptées, 3 rejetées avec motif, rien en base avant « Importer » ; puis import', async () => {
    const avant = await db.etudiant.count();
    const depose = await deposer(await classeur(lignes())).expect(201);
    // Correspondance explicite : celle mémorisée par un import précédent peut différer (critère 4).
    const lot = await http()
      .post(`/api/v1/imports/${depose.body.id}/correspondance`)
      .set('Cookie', gs)
      .send({
        correspondance: {
          1: 'matricule',
          2: 'nomsPrenoms',
          3: 'dateNaissance',
          4: 'lieuNaissance',
          5: 'sexe',
          6: 'nationalite',
          7: 'niveau',
          8: 'specialite',
          9: 'du1',
          10: 'recuDu1',
          11: 'dateDu1',
          12: 'frais',
          13: 'recuFrais',
          14: 'dateFrais',
          15: 'moratoire',
        },
      })
      .expect(200);
    expect(lot.body).toMatchObject({ statut: 'ANALYSE', lignes: 50, acceptees: 47, rejetees: 3, manquants: [] });
    const rejets = lot.body.details.filter((d: { statut: string }) => d.statut === 'REJETEE');
    expect(rejets.map((d: { ligne: number }) => d.ligne)).toEqual([12, 22, 32]); // lignes du fichier (titre + en-têtes)
    expect(rejets[0].motifs[0]).toMatch(/31\/02\/2006/);
    expect(rejets[1].motifs[0]).toMatch(/XYZ/);
    expect(rejets[2].motifs[0]).toMatch(/ligne 31/);
    const ligne45 = lot.body.details.find((d: { ligne: number }) => d.ligne === 47);
    expect(ligne45.avertissements[0]).toMatch(/Moratoire signalé/);
    expect(await db.etudiant.count()).toBe(avant); // aucune écriture à l'analyse

    const fait = await http().post(`/api/v1/imports/${lot.body.id}/executer`).set('Cookie', gs).expect(200);
    expect(fait.body).toMatchObject({ statut: 'VALIDE', acceptees: 47 });
    const e = await db.etudiant.findUniqueOrThrow({
      where: { matricule: matricule(1) },
      include: { inscriptions: { include: { paiements: true } } },
    });
    expect(e).toMatchObject({ noms: 'TESTIMPORT1', prenoms: 'Paul', origine: 'IMPORT' });
    expect(e.inscriptions[0]).toMatchObject({ fraisMedicaux: 'PAYES_PREINSCRIPTION' });
    expect(e.inscriptions[0]!.paiements.map((p) => p.montant)).toEqual([25000]);
    expect(await db.journalAudit.count({ where: { objetId: lot.body.id, action: 'IMPORT_VALIDE' } })).toBe(1);

    // Un second « Importer » sur le même lot est refusé.
    expect((await http().post(`/api/v1/imports/${lot.body.id}/executer`).set('Cookie', gs).expect(409)).body.code).toBe(
      'ETAT_INVALIDE',
    );

    // Les étudiants importés apparaissent dans les autorisations (25 000 FCFA et bordereau de préinscription).
    const aut = await http().get('/api/v1/autorisations?semestre=1&niveau=L1').set('Cookie', gs).expect(200);
    expect(aut.body.elements.find((l: { matricule: string }) => l.matricule === matricule(1))).toMatchObject({
      autorise: true,
    });
    expect(aut.body.elements.find((l: { matricule: string }) => l.matricule === matricule(41))).toMatchObject({
      autorise: false,
      motifs: ['DROITS'],
    });
  }, 60_000);

  it('critère 3 : réimport avec un nom corrigé → différence signalée, identité non modifiée (RG-35, invariant 13)', async () => {
    const lot = await deposer(
      await classeur(lignes((i) => (i === 1 ? 'TESTIMPORT1 Paulin' : `TESTIMPORT${i} Paul`))),
    ).expect(201);
    const l1 = lot.body.details.find((d: { apercu: { matricule: string } }) => d.apercu.matricule === matricule(1));
    expect(l1.differences).toEqual([{ champ: 'prenoms', ancienne: 'Paul', nouvelle: 'Paulin', appliquee: false }]);
    expect(l1.avertissements.join(' ')).toMatch(/correction d'identité/);
    await http().post(`/api/v1/imports/${lot.body.id}/executer`).set('Cookie', gs).expect(200);
    expect((await db.etudiant.findUniqueOrThrow({ where: { matricule: matricule(1) } })).prenoms).toBe('Paul');
    // Reçus déjà importés pour la même inscription : non dupliqués.
    expect(await db.paiement.count({ where: { numeroRecu: 'TI-DU-1' } })).toBe(1);
  }, 60_000);

  it('critère 4 : la correspondance modifiée est proposée au prochain import du même fichier', async () => {
    const lot = await deposer(await classeur(lignes())).expect(201);
    const sansMoratoire = Object.fromEntries(
      Object.entries(lot.body.correspondance as Record<string, string>).filter(([, c]) => c !== 'moratoire'),
    );
    const modifie = await http()
      .post(`/api/v1/imports/${lot.body.id}/correspondance`)
      .set('Cookie', gs)
      .send({ correspondance: sansMoratoire })
      .expect(200);
    expect(Object.values(modifie.body.correspondance)).not.toContain('moratoire');
    await http().post(`/api/v1/imports/${lot.body.id}/executer`).set('Cookie', gs).expect(200);
    const suivant = await deposer(await classeur(lignes())).expect(201);
    expect(suivant.body.correspondance).toEqual(modifie.body.correspondance);
    await http().post(`/api/v1/imports/${suivant.body.id}/abandonner`).set('Cookie', gs).expect(200);
  }, 60_000);

  it('critère 5 : un étudiant de secours présent dans l’import est confirmé', async () => {
    const secours = await db.etudiant.upsert({
      where: { matricule: matricule(60) },
      update: { confirmeParImport: false },
      create: {
        matricule: matricule(60),
        noms: 'SECOURS',
        prenoms: 'Test',
        dateNaissance: new Date('2006-04-12'),
        lieuNaissance: 'Ebolowa',
        sexe: 'F',
        nationalite: 'Camerounaise',
        origine: 'SECOURS',
        confirmeParImport: false,
      },
    });
    const ligne = [
      60,
      matricule(60),
      'SECOURS Test',
      '12/04/2006',
      'Ebolowa',
      'F',
      'Camerounaise',
      'L1',
      'SEG',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ];
    const lot = await deposer(await classeur([ligne])).expect(201);
    await http().post(`/api/v1/imports/${lot.body.id}/executer`).set('Cookie', gs).expect(200);
    expect((await db.etudiant.findUniqueOrThrow({ where: { id: secours.id } })).confirmeParImport).toBe(true);
  });

  it('critère 2 : si la base a changé depuis l’analyse, rien n’est écrit et une nouvelle analyse est demandée', async () => {
    const recu = `TI-CONFLIT-${Date.now()}`;
    const ligne = [
      70,
      matricule(70),
      'CONFLIT Recu',
      '12/04/2006',
      'Ebolowa',
      'M',
      'Camerounaise',
      'L1',
      'SEG',
      25000,
      recu,
      '10/10/2026',
      null,
      null,
      null,
      null,
    ];
    const lot = await deposer(await classeur([ligne])).expect(201);
    expect(lot.body.acceptees).toBe(1);
    // Entre l'analyse et l'import, le même reçu est enregistré pour un autre étudiant.
    const autre = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0002A' } } });
    await db.paiement.upsert({
      where: { banque_numeroRecu: { banque: 'CCA Bank', numeroRecu: recu } },
      update: {},
      create: {
        inscriptionId: autre.id,
        tranche: 2,
        montant: 1000,
        datePaiement: new Date(),
        numeroRecu: recu,
        banque: 'CCA Bank',
        saisiParId: 'test',
      },
    });
    const r = await http().post(`/api/v1/imports/${lot.body.id}/executer`).set('Cookie', gs).expect(422);
    expect(r.body.message).toMatch(/relancez l'analyse/);
    expect(await db.etudiant.count({ where: { matricule: matricule(70) } })).toBe(0);
    expect((await db.lotImport.findUniqueOrThrow({ where: { id: lot.body.id } })).statut).toBe('ANALYSE');
  });

  it('RG-08, RG-52 : montant de droits ou de frais différent de la règle → ligne rejetée, message clair', async () => {
    const run = Date.now();
    const ligne = (n: number, droits: number, frais: number) => [
      n,
      matricule(n),
      `MONTANT${n} Paul`,
      '12/04/2006',
      'Ebolowa',
      'M',
      'Camerounaise',
      'L1',
      'SEG',
      droits,
      `TI-MONTANT-${run}-${n}`,
      '10/10/2026',
      frais,
      null,
      null,
      null,
    ];
    const lot = await deposer(
      await classeur([ligne(81, 30000, 11000), ligne(82, 25000, 3000), ligne(83, 50000, 11000)]),
    );
    expect(lot.status).toBe(201);
    expect(lot.body).toMatchObject({ acceptees: 1, rejetees: 2 });
    const texte = JSON.stringify(lot.body);
    expect(texte).toContain('exactement de 25000 / 50000 FCFA');
    expect(texte).toContain('exactement de 11000 FCFA');
  });

  it('RG-19 : statut lu dans le fichier, signalé s’il manque, modifiable tant que le programme n’est pas généré', async () => {
    const run = String(Date.now()).slice(-4);
    const ancien = (lettre: string) => `21EM${run}${lettre}`;
    const fichier = async (donnees: [string, string | null][]) => {
      const c = new ExcelJS.Workbook();
      const f = c.addWorksheet('Inscrits');
      f.addRow([...ENTETES.slice(1, 9), 'STATUT']);
      for (const [m, statut] of donnees)
        f.addRow([m, 'STATUT Paul', '12/04/2003', 'Ebolowa', 'M', 'Camerounaise', 'L1', 'SEG', statut]);
      return Buffer.from(await c.xlsx.writeBuffer());
    };
    const ligne = (lot: { body: { details: { apercu: { matricule: string } }[] } }, m: string) =>
      lot.body.details.find((d) => d.apercu.matricule === m) as unknown as {
        statut: string;
        apercu: { statutInscription: string | null };
        motifs: string[];
        avertissements: string[];
        differences: unknown[];
      };
    const inscription = (m: string) => db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: m } } });

    const lot = await deposer(
      await fichier([
        [ancien('A'), 'Redoublant'],
        [ancien('B'), null],
        [ancien('C'), 'Passage conditionnel'],
        [ancien('D'), 'ancien'],
        [matricule(95), 'Redoublant'],
      ]),
    ).expect(201);
    expect(lot.body).toMatchObject({ acceptees: 3, rejetees: 2 });
    expect(ligne(lot, ancien('A'))).toMatchObject({ apercu: { statutInscription: 'REDOUBLANT' }, avertissements: [] });
    expect(ligne(lot, ancien('B')).avertissements.join(' ')).toMatch(/Statut non précisé/);
    expect(ligne(lot, ancien('C')).avertissements.join(' ')).toMatch(/matières dues/);
    expect(ligne(lot, ancien('D')).motifs.join(' ')).toMatch(/« ancien » n'est pas reconnu/);
    expect(ligne(lot, matricule(95)).motifs.join(' ')).toMatch(/entré cette année/);
    await http().post(`/api/v1/imports/${lot.body.id}/executer`).set('Cookie', gs).expect(200);
    expect((await inscription(ancien('A'))).statut).toBe('REDOUBLANT');
    expect((await inscription(ancien('B'))).statut).toBe('NOUVEAU');
    expect((await inscription(ancien('C'))).statut).toBe('PASSAGE_CONDITIONNEL');

    // Réimport : cellule vide = pas de changement ; autre statut = appliqué et journalisé.
    const correction = await deposer(
      await fichier([
        [ancien('A'), null],
        [ancien('B'), 'Redoublant'],
      ]),
    ).expect(201);
    // Ligne identique : l'aperçu dit que l'étudiant est déjà enregistré et que rien ne changera (4.14-a).
    expect(ligne(correction, ancien('A'))).toMatchObject({ differences: [] });
    expect(ligne(correction, ancien('A')).avertissements.join(' ')).toMatch(/déjà enregistré/);
    expect(ligne(correction, ancien('B')).differences).toEqual([
      { champ: 'statut', ancienne: 'NOUVEAU', nouvelle: 'REDOUBLANT', appliquee: true },
    ]);
    await http().post(`/api/v1/imports/${correction.body.id}/executer`).set('Cookie', gs).expect(200);
    expect((await inscription(ancien('A'))).statut).toBe('REDOUBLANT');
    const b = await inscription(ancien('B'));
    expect(b.statut).toBe('REDOUBLANT');
    expect(await db.journalAudit.count({ where: { objetId: b.id, action: 'INSCRIPTION_MODIFIEE' } })).toBe(1);

    // Programme généré entre l'aperçu et l'import : rien n'est écrit ; ensuite la ligne est rejetée.
    const tardif = await deposer(await fichier([[ancien('B'), 'Nouveau']])).expect(201);
    expect(tardif.body.acceptees).toBe(1);
    const matiere = await db.matiere.findFirstOrThrow({ where: { ue: { formationId: b.formationId } } });
    const ligneGeneree = await db.ligneProgramme.create({
      data: { inscriptionId: b.id, matiereId: matiere.id, type: 'REPRISE', creeParId: 'test' },
    });
    try {
      await http().post(`/api/v1/imports/${tardif.body.id}/executer`).set('Cookie', gs).expect(422);
      const refuse = await deposer(await fichier([[ancien('B'), 'Nouveau']])).expect(201);
      expect(ligne(refuse, ancien('B')).motifs.join(' ')).toMatch(/programme est déjà généré/);
    } finally {
      await db.ligneProgramme.delete({ where: { id: ligneGeneree.id } }); // le jeu d'essai attend une année sans programme
    }
    expect((await inscription(ancien('B'))).statut).toBe('REDOUBLANT');
  }, 60_000);

  it('année sans règles validées : dépôt refusé avec un message clair, aucun import vide créé', async () => {
    const annee = await db.anneeAcademique.create({
      data: {
        libelle: `sans-regles-${Date.now()}`,
        dateDebut: new Date('2040-09-01'),
        dateFin: new Date('2041-08-31'),
        statut: 'EN_PREPARATION',
      },
    });
    try {
      const r = await http()
        .post('/api/v1/imports')
        .set('Cookie', gs)
        .field('type', 'ETUDIANTS')
        .field('annee', annee.id)
        .attach('fichier', await classeur(lignes()), 'inscrits.xlsx')
        .expect(422);
      expect(r.body.message).toContain("n'a pas encore de règles d'évaluation validées");
      expect(await db.lotImport.count({ where: { anneeId: annee.id } })).toBe(0);
    } finally {
      await db.anneeAcademique.delete({ where: { id: annee.id } });
    }
  });

  it('historique : liste filtrée et consultation d’un lot ; type ou année inconnus refusés', async () => {
    const liste = await http().get('/api/v1/imports?type=ETUDIANTS&statut=VALIDE').set('Cookie', gs).expect(200);
    expect(liste.body.length).toBeGreaterThan(0);
    expect(liste.body.every((l: { statut: string }) => l.statut === 'VALIDE')).toBe(true);
    await http().get(`/api/v1/imports/${liste.body[0].id}`).set('Cookie', gs).expect(200);
    await http().get('/api/v1/imports/00000000-0000-4000-8000-000000000000').set('Cookie', gs).expect(404);
    expect((await http().get('/api/v1/imports?type=MAQUETTE').set('Cookie', gs).expect(422)).body.champ).toBe('type');
    await http().get('/api/v1/imports?type=NOTES_TD').set('Cookie', gs).expect(403); // F-17 : OSE et RE
    await http()
      .get('/api/v1/autorisations?semestre=1&annee=00000000-0000-4000-8000-000000000000')
      .set('Cookie', gs)
      .expect(404);
    // OSE ne voit que les lots NOTES_TD (F-17), jamais ceux des étudiants (F-07).
    const lotsOse = (await http().get('/api/v1/imports').set('Cookie', ose).expect(200)).body as { type: string }[];
    expect(lotsOse.filter((l) => l.type !== 'NOTES_TD')).toEqual([]);
  });

  it('droits : un profil sans F-07 ne dépose pas d’import d’étudiants (403)', async () => {
    const r = await deposer(await classeur(lignes()), ose).expect(403);
    expect(r.body.code).toBe('DROIT_INSUFFISANT');
  });

  it('modèle téléchargeable, reconnu tel quel au rechargement ; rapport des rejets en Excel', async () => {
    const modele = await http()
      .get('/api/v1/imports/modeles/ETUDIANTS')
      .set('Cookie', gs)
      .buffer(true)
      .parse((res, cb) => {
        const morceaux: Buffer[] = [];
        res.on('data', (m: Buffer) => morceaux.push(m));
        res.on('end', () => cb(null, Buffer.concat(morceaux)));
      })
      .expect(200);
    const lot = await http()
      .post('/api/v1/imports')
      .set('Cookie', gs)
      .field('type', 'ETUDIANTS')
      .attach('fichier', modele.body as Buffer, 'modele.xlsx')
      .expect(201);
    expect(Object.keys(lot.body.correspondance)).toHaveLength(lot.body.entetes.length); // chaque colonne du modèle reconnue
    await http().post(`/api/v1/imports/${lot.body.id}/abandonner`).set('Cookie', gs).expect(200);

    const avecRejets = await deposer(await classeur(lignes())).expect(201);
    await http()
      .get(`/api/v1/imports/${avecRejets.body.id}/rejets.xlsx`)
      .set('Cookie', gs)
      .expect(200)
      .expect('Content-Type', /spreadsheetml/);
    await http().post(`/api/v1/imports/${avecRejets.body.id}/abandonner`).set('Cookie', gs).expect(200);
  });
});
