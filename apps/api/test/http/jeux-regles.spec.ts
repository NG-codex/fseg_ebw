// É-04 règles d'évaluation (I1-06, F-05) : critères 1 à 4, circuit brouillon → en attente → en vigueur, version
// figée, calcul d'essai (RG-01 à RG-04, RG-06, RG-27) et schéma des paramètres.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { Annee, JeuReglesVue, Maquette } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { JEU_REGLES_PAR_DEFAUT } from '../../src/seed/jeu-regles-defaut.js';
import { ANNEE, semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { noter, nouvelleAnnee } from './parametrage-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
const cookies: Record<string, string> = {};
const http = () => request(app.getHttpServer());
let annee: Annee;

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  for (const p of ['GS', 'RE', 'SJ', 'RF']) {
    await preparerCompte(db, `test.jr.${p.toLowerCase()}`, { profils: [p] });
    cookies[p] = await connecter(app, `test.jr.${p.toLowerCase()}`);
  }
  // Cumul GS + RE (EQUIPE_REDUITE, AGENT_CISI) : saisit (E) et valide (V) F-05.
  await preparerCompte(db, 'test.jr.gsre', { profils: ['GS', 'RE'] });
  cookies.GSRE = await connecter(app, 'test.jr.gsre');
  annee = await nouvelleAnnee(app, cookies.GS!);
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

const jeux = async (anneeId = annee.id) =>
  (await http().get(`/api/v1/jeux-regles?annee=${anneeId}`).set('Cookie', cookies.SJ!).expect(200))
    .body as JeuReglesVue[];

describe('É-04 circuit d’une version du jeu de règles', () => {
  let brouillon: JeuReglesVue;

  it('première version : paramètres obligatoires faute de version précédente ; brouillon créé par GS', async () => {
    const vide = await http()
      .post('/api/v1/jeux-regles')
      .set('Cookie', cookies.GS!)
      .send({ anneeId: annee.id })
      .expect(422);
    expect(vide.body.champ).toBe('parametres');
    const r = await http()
      .post('/api/v1/jeux-regles')
      .set('Cookie', cookies.GS!)
      .send({ anneeId: annee.id, parametres: JEU_REGLES_PAR_DEFAUT })
      .expect(201);
    brouillon = r.body as JeuReglesVue;
    expect(brouillon).toMatchObject({ numero: 1, statut: 'BROUILLON', version: 1, validePar: null });
    expect(brouillon.creePar).toBeTruthy();
    const second = await http()
      .post('/api/v1/jeux-regles')
      .set('Cookie', cookies.GS!)
      .send({ anneeId: annee.id })
      .expect(422);
    expect(second.body.message).toContain('La version 1 est déjà en préparation');
  });

  it('critère 1 : seuil hors de [0 ; 20] refusé avec son message ; autres contrôles d’É-04', async () => {
    const parametres = { ...JEU_REGLES_PAR_DEFAUT, seuilValidation: { matiere: '25', ue: '10' } };
    const r = await http()
      .patch(`/api/v1/jeux-regles/${brouillon.id}`)
      .set('Cookie', cookies.GS!)
      .send({ parametres, version: brouillon.version })
      .expect(400);
    expect(r.body).toMatchObject({
      code: 'VALIDATION',
      champ: 'parametres.seuilValidation.matiere',
      message: 'Le seuil doit être compris entre 0 et 20.',
    });
    const td = { ...JEU_REGLES_PAR_DEFAUT, td: { ...JEU_REGLES_PAR_DEFAUT.td, presenceMax: 10 } };
    const total = await http()
      .patch(`/api/v1/jeux-regles/${brouillon.id}`)
      .set('Cookie', cookies.GS!)
      .send({ parametres: td, version: brouillon.version })
      .expect(400);
    expect(total.body.message).toBe('La présence et le contrôle continu doivent totaliser 20.');
  });

  it('critère 4 : RE ne modifie ni ne soumet le brouillon ; GS ne valide pas', async () => {
    const parametres = { ...JEU_REGLES_PAR_DEFAUT, delaiRequetesJours: 10 };
    await http()
      .patch(`/api/v1/jeux-regles/${brouillon.id}`)
      .set('Cookie', cookies.RE!)
      .send({ parametres, version: brouillon.version })
      .expect(403);
    await http().post(`/api/v1/jeux-regles/${brouillon.id}/soumettre`).set('Cookie', cookies.RE!).send({}).expect(403);
    const modifie = await http()
      .patch(`/api/v1/jeux-regles/${brouillon.id}`)
      .set('Cookie', cookies.GS!)
      .send({ parametres, version: brouillon.version })
      .expect(200);
    expect(modifie.body).toMatchObject({ statut: 'BROUILLON', version: 2, parametres: { delaiRequetesJours: 10 } });
    await http()
      .patch(`/api/v1/jeux-regles/${brouillon.id}`)
      .set('Cookie', cookies.GS!)
      .send({ parametres, version: 1 })
      .expect(409);
    // Une version encore en brouillon ne se valide pas.
    await http().post(`/api/v1/jeux-regles/${brouillon.id}/valider`).set('Cookie', cookies.RE!).send({}).expect(409);
    const soumis = await http()
      .post(`/api/v1/jeux-regles/${brouillon.id}/soumettre`)
      .set('Cookie', cookies.GS!)
      .send({ version: 2 })
      .expect(200);
    expect(soumis.body).toMatchObject({ statut: 'EN_ATTENTE' });
    expect(soumis.body.soumisLe).toBeTruthy();
    await http().post(`/api/v1/jeux-regles/${brouillon.id}/valider`).set('Cookie', cookies.GS!).send({}).expect(403);
    // En attente : plus modifiable.
    const fige = await http()
      .patch(`/api/v1/jeux-regles/${brouillon.id}`)
      .set('Cookie', cookies.GS!)
      .send({ parametres, version: 3 })
      .expect(409);
    expect(fige.body.code).toBe('ETAT_INVALIDE');
    const valide = await http()
      .post(`/api/v1/jeux-regles/${brouillon.id}/valider`)
      .set('Cookie', cookies.RE!)
      .send({ version: 3 })
      .expect(200);
    expect(valide.body).toMatchObject({ statut: 'EN_VIGUEUR', numero: 1 });
    expect(valide.body.validePar).toBeTruthy();
    expect(
      await db.journalAudit.count({
        where: {
          objetId: brouillon.id,
          action: { in: ['JEU_REGLES_CREE', 'JEU_REGLES_MODIFIE', 'JEU_REGLES_SOUMIS', 'JEU_REGLES_VALIDE'] },
        },
      }),
    ).toBe(4);
  });

  it('critère 3 : nouvelle version validée alors que des notes existent : l’ancienne est conservée, figée, et les calculs gardent la leur', async () => {
    // Une note dans l'année : la version en vigueur devient « figée ».
    const f = await db.formation.create({
      data: {
        anneeId: annee.id,
        niveauId: (await db.niveau.findUniqueOrThrow({ where: { code: 'L1' } })).id,
        filiereId: (await db.filiere.findUniqueOrThrow({ where: { code: 'SEG' } })).id,
      },
    });
    const ue = await db.ue.create({
      data: { formationId: f.id, code: 'ECO101', intitule: 'Économie', semestre: 1, credits: 4 },
    });
    const m = await db.matiere.create({ data: { ueId: ue.id, code: 'ECO1011', intitule: 'Micro', credits: 4 } });
    await noter(db, m.id);
    expect((await jeux())[0]).toMatchObject({ numero: 1, statut: 'FIGEE' });
    const ancien = (await jeux())[0]!;
    const session = await db.session.create({ data: { anneeId: annee.id, semestre: 1, type: 'NORMALE' } });
    const execution = await db.executionCalcul.create({
      data: {
        sessionId: session.id,
        numero: 1,
        reference: `CALC-${annee.libelle}-S1N-001`,
        jeuReglesId: ancien.id,
        empreinteEntrees: 'test',
        empreinteSorties: 'test',
        anomalies: [],
        statistiques: [],
        classement: [],
        admisRattrapage: [],
        acquisACreer: [],
        lanceParId: 'test',
      },
    });

    // Faire évoluer une version figée : nouvelle version (copie de la précédente), soumise puis validée.
    const v2 = (
      await http().post('/api/v1/jeux-regles').set('Cookie', cookies.GS!).send({ anneeId: annee.id }).expect(201)
    ).body as JeuReglesVue;
    expect(v2).toMatchObject({ numero: 2, statut: 'BROUILLON', parametres: { delaiRequetesJours: 10 } });
    await http().post(`/api/v1/jeux-regles/${v2.id}/soumettre`).set('Cookie', cookies.GS!).send({}).expect(200);
    await http()
      .post(`/api/v1/jeux-regles/${v2.id}/valider`)
      .set('Cookie', cookies.RE!)
      .send({ motif: 'Les calculs déjà enregistrés gardent l’ancienne version.' })
      .expect(200);
    const liste = await jeux();
    expect(liste.map((j) => [j.numero, j.statut])).toEqual([
      [2, 'FIGEE'],
      [1, 'REMPLACEE'],
    ]);
    expect((await db.jeuRegles.findUniqueOrThrow({ where: { id: ancien.id } })).fige).toBe(true);
    expect((await db.executionCalcul.findUniqueOrThrow({ where: { id: execution.id } })).jeuReglesId).toBe(ancien.id);
    expect(liste[1]!.parametres).toEqual(ancien.parametres);
  });
});

describe('É-04 calcul d’essai (« Tester ») et schéma', () => {
  let matiere70: string;
  let matiere100: string;
  beforeAll(async () => {
    const l1 = await db.formation.findFirstOrThrow({
      where: { annee: { libelle: ANNEE }, niveau: { code: 'L1' } },
    });
    const m = (await http().get(`/api/v1/formations/${l1.id}/ues`).set('Cookie', cookies.SJ!).expect(200))
      .body as Maquette;
    const matieres = m.ues.flatMap((u) => u.matieres);
    matiere70 = matieres.find((x) => x.poidsEe === 70 && x.modeTd === 'PRESENCE_ET_CC')!.id;
    matiere100 = matieres.find((x) => x.poidsEe === 100)!.id;
  });

  const tester = (corps: object, profil = 'SJ') =>
    http().post('/api/v1/jeux-regles/tester').set('Cookie', cookies[profil]!).send(corps);

  it('critère 2 : TD 6/8 + 9/12, examen 10 → 11,50, validé (règles en vigueur)', async () => {
    const r = await tester({ matiereId: matiere70, presence: '6', controleContinu: '9', examen: '10' }).expect(200);
    expect(r.body).toMatchObject({ noteTd: '15', noteFinale: '11.50', decision: 'VALIDE', lettre: 'C+' });
    expect(r.body.mention).toEqual({ fr: 'Passable', en: 'Average' });
  });

  it('règles du formulaire, matière sans TD (RG-03), absence (RG-06), contrôle continu seul, erreurs de saisie', async () => {
    const parametres = { ...JEU_REGLES_PAR_DEFAUT, seuilValidation: { matiere: '12', ue: '10' } };
    const brouillon = await tester({ parametres, matiereId: matiere70, noteTd: '15', examen: '10' }, 'GS').expect(200);
    expect(brouillon.body).toMatchObject({ noteFinale: '11.50', decision: 'NON_VALIDE' });
    expect((await tester({ matiereId: matiere100, examen: '9.5' }).expect(200)).body).toMatchObject({
      noteTd: null,
      noteFinale: '9.50',
      decision: 'NON_VALIDE',
    });
    expect((await tester({ matiereId: matiere70, noteTd: '12', examen: null }).expect(200)).body).toMatchObject({
      decision: 'ABSENT',
      noteFinale: null,
      lettre: null,
    });
    const ccSeul = await tester({ poidsEe: 70, poidsTd: 30, modeTd: 'CC_SEUL', controleContinu: '16', examen: '12' });
    expect(ccSeul.body).toMatchObject({ noteTd: '16', noteFinale: '13.20', decision: 'VALIDE' });
    const jeu = (await jeux(annee.id))[0]!;
    const tpe = await tester({
      jeuId: jeu.id,
      poidsEe: 60,
      poidsTd: 20,
      poidsTpe: 20,
      noteTd: '10',
      noteTpe: '20',
      examen: '10',
    });
    expect(tpe.body.noteFinale).toBe('12.00');

    expect(
      (await tester({ matiereId: matiere70, presence: '9', controleContinu: '9', examen: '10' }).expect(422)).body
        .message,
    ).toBe('La présence ne dépasse pas 8 et le contrôle continu 12.');
    await tester({ poidsEe: 70, poidsTd: 30, modeTd: 'CC_SEUL', controleContinu: '20.5', examen: '10' }).expect(400);
    expect((await tester({ matiereId: matiere70, examen: '10' }).expect(422)).body.champ).toBe('noteTd');
    expect((await tester({ poidsEe: 80, poidsTd: 0, poidsTpe: 20, examen: '10' }).expect(422)).body.champ).toBe(
      'noteTpe',
    );
    expect((await tester({ poidsEe: 70, poidsTd: 20, noteTd: '10', examen: '10' }).expect(422)).body.message).toContain(
      'totalisent 90 %',
    );
    await tester({ matiereId: '00000000-0000-4000-8000-000000000001', examen: '10' }).expect(404);
    await tester({ jeuId: '00000000-0000-4000-8000-000000000001', matiereId: matiere70, examen: '10' }).expect(404);
    const sansJeu = await nouvelleAnnee(app, cookies.GS!);
    expect((await tester({ anneeId: sansJeu.id, matiereId: matiere100, examen: '10' }).expect(422)).body.message).toBe(
      "Aucun jeu de règles n'est défini pour cette année.",
    );
  });

  it('schéma des paramètres et paramètres provisoires ; lecture de l’année ouverte par défaut', async () => {
    const r = await http().get('/api/v1/jeux-regles/schema').set('Cookie', cookies.RF!).expect(200);
    expect(r.body.schema.properties.arrondi).toBeTruthy();
    expect(r.body.provisoires).toContainEqual({ chemin: 'ponderationUe', question: 'Q25' });
    const enVigueur = (await http().get('/api/v1/jeux-regles').set('Cookie', cookies.RF!).expect(200))
      .body as JeuReglesVue[];
    expect(enVigueur.at(-1)).toMatchObject({ numero: 1 });
    expect(['EN_VIGUEUR', 'FIGEE']).toContain(enVigueur.find((j) => j.validePar)!.statut);
    await http()
      .patch('/api/v1/jeux-regles/00000000-0000-4000-8000-000000000001')
      .set('Cookie', cookies.GS!)
      .send({ parametres: JEU_REGLES_PAR_DEFAUT, version: 1 })
      .expect(404);
  });
});

describe('É-04 quatre yeux (F-05) : une version n’est jamais validée par son auteur', () => {
  const valider = (id: string, cookie: string) =>
    http().post(`/api/v1/jeux-regles/${id}/valider`).set('Cookie', cookie).send({});
  const soumettre = (id: string, cookie: string) =>
    http().post(`/api/v1/jeux-regles/${id}/soumettre`).set('Cookie', cookie).send({}).expect(200);
  const creer = async (anneeId: string, cookie: string) =>
    (
      await http()
        .post('/api/v1/jeux-regles')
        .set('Cookie', cookie)
        .send({ anneeId, parametres: JEU_REGLES_PAR_DEFAUT })
        .expect(201)
    ).body as JeuReglesVue;

  it('GS + RE crée et soumet : sa validation est refusée (422 memeAuteur), un autre RE valide', async () => {
    const a = await nouvelleAnnee(app, cookies.GS!);
    const j = await creer(a.id, cookies.GSRE!);
    await soumettre(j.id, cookies.GSRE!);
    const refus = await valider(j.id, cookies.GSRE!).expect(422);
    expect(refus.body).toMatchObject({ code: 'REGLE_METIER', params: { fonction: 'F-05' } });
    expect((await db.jeuRegles.findUniqueOrThrow({ where: { id: j.id } })).statut).toBe('EN_ATTENTE');
    expect((await valider(j.id, cookies.RE!).expect(200)).body.statut).toBe('EN_VIGUEUR');
  });

  it('modifier ou soumettre la version d’un autre en fait aussi l’auteur ; sinon GS + RE valide', async () => {
    const a = await nouvelleAnnee(app, cookies.GS!);
    const j = await creer(a.id, cookies.GS!);
    await soumettre(j.id, cookies.GSRE!);
    await valider(j.id, cookies.GSRE!).expect(422);
    await valider(j.id, cookies.RE!).expect(200);
    const k = await creer(a.id, cookies.GS!);
    const parametres = { ...JEU_REGLES_PAR_DEFAUT, seuilValidation: { matiere: '10', ue: '10' } };
    await http()
      .patch(`/api/v1/jeux-regles/${k.id}`)
      .set('Cookie', cookies.GSRE!)
      .send({ parametres, version: k.version })
      .expect(200);
    await soumettre(k.id, cookies.GS!);
    await valider(k.id, cookies.GSRE!).expect(422);
    await valider(k.id, cookies.RE!).expect(200);
    const l = await creer(a.id, cookies.GS!);
    await soumettre(l.id, cookies.GS!);
    expect((await valider(l.id, cookies.GSRE!).expect(200)).body.statut).toBe('EN_VIGUEUR');
  });
});
