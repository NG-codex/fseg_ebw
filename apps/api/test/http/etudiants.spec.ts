// É-06 liste et fiche étudiant (I1-08) : critères 1 à 4 et 8, coordonnées, saisie de secours.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { LigneEtudiant } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { ANNEE, semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
const cookies: Record<string, string> = {};
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  for (const p of ['GS', 'OSE', 'OSN', 'RE', 'ENS']) {
    await preparerCompte(db, `test.etu.${p.toLowerCase()}`, { profils: [p] });
    cookies[p] = await connecter(app, `test.etu.${p.toLowerCase()}`);
  }
  // Cumul GS + RE (EQUIPE_REDUITE, AGENT_CISI) : saisit (E) et valide (V) F-08 bis.
  await preparerCompte(db, 'test.etu.gsre', { profils: ['GS', 'RE'] });
  cookies.GSRE = await connecter(app, 'test.etu.gsre');
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

const lister = (profil: string, requete: string) =>
  http().get(`/api/v1/etudiants?${requete}`).set('Cookie', cookies[profil]!);

describe('É-06 étudiants (I1-08)', () => {
  it('critère 1 : recherche sans tenir compte des accents ni de la casse', async () => {
    const r = await lister('GS', 'q=mbarga&taille=200').expect(200);
    expect(r.body.total).toBeGreaterThan(0);
    expect(r.body.elements.every((e: LigneEtudiant) => `${e.noms} ${e.prenoms}`.toUpperCase().includes('MBARGA'))).toBe(
      true,
    );
    // Un nom et un prénom accentués, retrouvés par une recherche sans accents.
    await db.etudiant.upsert({
      where: { matricule: '24EM9990C' },
      update: {},
      create: {
        matricule: '24EM9990C',
        noms: 'MBÉLÉ',
        prenoms: 'Cédric',
        dateNaissance: new Date('2002-03-04'),
        lieuNaissance: 'Ebolowa',
        sexe: 'M',
        nationalite: 'Camerounaise',
        origine: 'IMPORT',
      },
    });
    const accents = await lister('GS', 'q=mbele%20cedric&taille=200').expect(200);
    expect(accents.body.elements.map((e: LigneEtudiant) => e.matricule)).toEqual(['24EM9990C']);
  });

  it('liste paginée, âge calculé, formation et situation de paiement (GS)', async () => {
    const r = await lister('GS', 'taille=5&tri=matricule:asc&niveau=L1').expect(200);
    expect(r.body).toMatchObject({ page: 1, taille: 5 });
    expect(r.body.elements).toHaveLength(5);
    expect(r.body.total).toBeGreaterThanOrEqual(40);
    const e = r.body.elements[0] as LigneEtudiant;
    expect(e.age).toBeGreaterThan(15);
    expect(e.inscription).toMatchObject({ niveau: 'L1' });
    expect(e.paiement).toMatchObject({ total: 50000 });
  });

  it('en-tête de la liste : total des étudiants et nombre d’inscrits de l’année (10.8-c)', async () => {
    const annee = await db.anneeAcademique.findUniqueOrThrow({ where: { libelle: ANNEE } });
    const r = await lister('GS', `annee=${annee.id}&taille=1`).expect(200);
    const sansInscription = await db.etudiant.count({
      where: { inscriptions: { none: { formation: { anneeId: annee.id } } } },
    });
    expect(r.body.inscrits).toBe(r.body.total - sansInscription);
    expect(r.body.inscrits).toBeLessThanOrEqual(r.body.total);
  });

  it('critère 2 : l’opérateur des en-têtes ne voit ni paiements ni notes', async () => {
    const id = (await lister('OSE', 'matricule=26EM0001A').expect(200)).body.elements[0].id as string;
    expect((await lister('OSE', 'matricule=26EM0001A')).body.elements[0].paiement).toBeNull();
    const ose = await http().get(`/api/v1/etudiants/${id}`).set('Cookie', cookies.OSE!).expect(200);
    expect(ose.body).toMatchObject({ paiements: null, resultats: null, autorisation: null });
    const gs = await http().get(`/api/v1/etudiants/${id}`).set('Cookie', cookies.GS!).expect(200);
    expect(gs.body.paiements.length).toBeGreaterThan(0);
    expect(gs.body.autorisation.semestre1).toMatchObject({ autorise: true });
  });

  it('critère 3 : l’enseignant ne voit que les étudiants de ses matières (sinon : liste vide, fiche introuvable)', async () => {
    const autre = (await lister('GS', 'matricule=26EM0001A').expect(200)).body.elements[0].id as string;
    const u = await db.utilisateur.findUniqueOrThrow({ where: { identifiant: 'test.etu.ens' } });
    await db.affectationEnseignement.deleteMany({ where: { enseignant: { utilisateurId: u.id } } });
    expect((await lister('ENS', 'taille=200').expect(200)).body.total).toBe(0);
    await http().get(`/api/v1/etudiants/${autre}`).set('Cookie', cookies.ENS!).expect(404);

    const enseignant = await db.enseignant.upsert({
      where: { code: 'TEST-ENS-ETU' },
      update: { utilisateurId: u.id },
      create: { code: 'TEST-ENS-ETU', nom: 'TEST', prenoms: 'Enseignant', utilisateurId: u.id },
    });
    const matiere = await db.matiere.findFirstOrThrow({
      where: {
        ue: { formation: { niveau: { code: 'L3' }, specialite: { code: 'CCA' }, annee: { libelle: ANNEE } } }, // année du jeu de développement (d'autres tests créent leurs années)
      },
    });
    await db.affectationEnseignement.create({
      data: {
        matiereId: matiere.id,
        enseignantId: enseignant.id,
        role: 'RESPONSABLE',
        dateDebut: new Date('2026-10-01'),
        statut: 'VALIDEE',
        creeParId: u.id,
      },
    });
    // Le programme fait foi, pas la formation (RG-19, invariant 12). Deux inscrits de la formation de la matière, sans
    // programme sur elle : l'un la suit, l'autre en est dispensé (acquis, RG-20) ; un inscrit d'une autre formation
    // la doit (dette, RG-22).
    const { formationId } = await db.ue.findUniqueOrThrow({ where: { id: matiere.ueId } });
    const [suit, dispense] = await db.inscription.findMany({
      where: { formationId, programme: { none: { matiereId: matiere.id } } },
      orderBy: { id: 'asc' },
      take: 2,
    });
    const doit = await db.inscription.findFirstOrThrow({
      where: { etudiantId: autre, formation: { annee: { libelle: ANNEE } } },
    });
    const avant = new Set(
      ((await lister('ENS', 'taille=200').expect(200)).body.elements as LigneEtudiant[]).map((e) => e.id),
    );
    // Sans ligne de programme, être inscrit dans la formation de la matière ne suffit pas.
    expect(avant.has(suit!.etudiantId)).toBe(false);
    const lignes = await Promise.all(
      [
        { inscriptionId: suit!.id, type: 'COURANTE' as const, dispensee: false },
        { inscriptionId: dispense!.id, type: 'COURANTE' as const, dispensee: true },
        { inscriptionId: doit.id, type: 'DETTE' as const, dispensee: false },
      ].map((l) => db.ligneProgramme.create({ data: { ...l, matiereId: matiere.id, creeParId: u.id } })),
    );
    try {
      const vus = (await lister('ENS', 'taille=200').expect(200)).body.elements as LigneEtudiant[];
      expect(vus.map((e) => e.id).sort()).toEqual([...new Set([...avant, suit!.etudiantId, autre])].sort());
      // Fiche et acquis : visibles pour qui suit ou doit la matière, introuvables pour le dispensé.
      await http().get(`/api/v1/etudiants/${suit!.etudiantId}`).set('Cookie', cookies.ENS!).expect(200);
      await http().get(`/api/v1/etudiants/${autre}`).set('Cookie', cookies.ENS!).expect(200);
      await http().get(`/api/v1/etudiants/${dispense!.etudiantId}`).set('Cookie', cookies.ENS!).expect(404);
      await http().get(`/api/v1/etudiants/${suit!.etudiantId}/acquis`).set('Cookie', cookies.ENS!).expect(200);
      await http().get(`/api/v1/etudiants/${dispense!.etudiantId}/acquis`).set('Cookie', cookies.ENS!).expect(404);
      // Une ligne annulée ne compte plus.
      await db.ligneProgramme.update({ where: { id: lignes[2]!.id }, data: { annulee: true } });
      await http().get(`/api/v1/etudiants/${autre}`).set('Cookie', cookies.ENS!).expect(404);
    } finally {
      // Lignes propres à ce test : retirées pour ne pas changer les programmes des autres suites.
      await db.ligneProgramme.deleteMany({ where: { id: { in: lignes.map((l) => l.id) } } });
    }
  });

  it('critère 4 : coordonnées modifiables (version vérifiée, journal), identité et matricule jamais', async () => {
    const id = (await lister('GS', 'matricule=26EM0002A').expect(200)).body.elements[0].id as string;
    const fiche = await http().get(`/api/v1/etudiants/${id}`).set('Cookie', cookies.GS!).expect(200);
    const refus = await http()
      .patch(`/api/v1/etudiants/${id}`)
      .set('Cookie', cookies.GS!)
      .send({ noms: 'AUTRE', version: fiche.body.version })
      .expect(400);
    expect(refus.body.code).toBe('VALIDATION');
    await http()
      .patch(`/api/v1/etudiants/${id}`)
      .set('Cookie', cookies.GS!)
      .send({ telephone: '12345', version: fiche.body.version })
      .expect(400);

    const ok = await http()
      .patch(`/api/v1/etudiants/${id}`)
      .set('Cookie', cookies.GS!)
      .send({ telephone: '6 91 22 48 15', adresse: 'Quartier Nko’ovos, Ebolowa', version: fiche.body.version })
      .expect(200);
    expect(ok.body.coordonnees).toMatchObject({ telephone: '+237691224815', adresse: 'Quartier Nko’ovos, Ebolowa' });
    expect(ok.body.version).toBe(fiche.body.version + 1);
    expect(ok.body.identite.noms).toBe(fiche.body.identite.noms);
    // Version périmée : 409.
    expect(
      (
        await http()
          .patch(`/api/v1/etudiants/${id}`)
          .set('Cookie', cookies.GS!)
          .send({ adresse: 'Ailleurs', version: fiche.body.version })
          .expect(409)
      ).body.code,
    ).toBe('VERSION_PERIMEE');
    expect(
      await db.journalAudit.count({ where: { objetId: id, action: 'ETUDIANT_COORDONNEES_MODIFIEES' } }),
    ).toBeGreaterThan(0);
  });

  it('critère 8 : l’opérateur de saisie des notes n’a accès ni à la liste ni aux fiches', async () => {
    await lister('OSN', '').expect(403);
  });

  it('saisie de secours (F-08 bis) : contrôles, badge, validation par le responsable des examens', async () => {
    const formation = await db.formation.findFirstOrThrow({
      where: { niveau: { code: 'L2' }, annee: { statut: 'OUVERTE' } },
    });
    const matricule = `25EM${String(Date.now() % 10000).padStart(4, '0')}B`;
    const saisie = {
      matricule,
      noms: 'Ndzana',
      prenoms: 'Rose',
      sexe: 'F',
      dateNaissance: '2005-06-01',
      lieuNaissance: 'Ebolowa',
      nationalite: 'Camerounaise',
      formationId: formation.id,
      motif: 'Absent du fichier de reprise du 12/10/2026',
    };
    await http()
      .post('/api/v1/etudiants/secours')
      .set('Cookie', cookies.GS!)
      .send({ ...saisie, matricule: 'ABC' })
      .expect(400);
    await http()
      .post('/api/v1/etudiants/secours')
      .set('Cookie', cookies.GS!)
      .send({ ...saisie, motif: 'court' })
      .expect(400);
    // 10.8-a : naissance dans le futur ou trop récente, baccalauréat futur ou antérieur à la naissance : 400.
    const annee = new Date().getFullYear();
    for (const [corps, champ] of [
      [{ dateNaissance: `${annee + 5}-05-12` }, 'dateNaissance'],
      [{ dateNaissance: `${annee - 3}-01-01` }, 'dateNaissance'],
      [{ anneeBac: annee + 9 }, 'anneeBac'],
      [{ anneeBac: 2001 }, 'anneeBac'],
    ] as const) {
      const r = await http()
        .post('/api/v1/etudiants/secours')
        .set('Cookie', cookies.GS!)
        .send({ ...saisie, ...corps })
        .expect(400);
      expect(r.body.champ).toBe(champ);
    }
    const cree = await http().post('/api/v1/etudiants/secours').set('Cookie', cookies.GS!).send(saisie).expect(201);
    expect(cree.body).toMatchObject({
      matricule,
      origine: 'SECOURS',
      secoursNonConfirme: true,
      identite: { noms: 'NDZANA' },
    });
    expect(
      (await http().post('/api/v1/etudiants/secours').set('Cookie', cookies.GS!).send(saisie).expect(422)).body.champ,
    ).toBe('matricule');
    expect(
      (await lister('GS', 'secours=true&taille=200')).body.elements.some(
        (e: LigneEtudiant) => e.matricule === matricule,
      ),
    ).toBe(true);
    // 10.8-b : la fiche attend la validation du responsable des examens : carte « À faire » et filtre de la liste.
    const aValider = async () =>
      (await lister('RE', 'secours=A_VALIDER&taille=200').expect(200)).body.elements.some(
        (e: LigneEtudiant) => e.matricule === matricule,
      );
    expect(await aValider()).toBe(true);
    const carte = async () =>
      (
        (await http().get('/api/v1/tableau-de-bord').set('Cookie', cookies.RE!).expect(200)).body.cartes as {
          code: string;
          compteur: number;
          filtres: Record<string, string>;
        }[]
      ).find((c) => c.code === 'SECOURS_A_VALIDER');
    expect(await carte()).toMatchObject({ filtres: { secours: 'A_VALIDER' } });
    const avant = (await carte())!.compteur;

    await http().post(`/api/v1/etudiants/${cree.body.id}/valider-secours`).set('Cookie', cookies.GS!).expect(403);
    // Version lue obligatoire (invariant 10) : absente → 400, périmée → 409.
    await http()
      .post(`/api/v1/etudiants/${cree.body.id}/valider-secours`)
      .set('Cookie', cookies.RE!)
      .send({})
      .expect(400);
    expect(
      (
        await http()
          .post(`/api/v1/etudiants/${cree.body.id}/valider-secours`)
          .set('Cookie', cookies.RE!)
          .send({ version: cree.body.version + 5 })
          .expect(409)
      ).body.code,
    ).toBe('VERSION_PERIMEE');
    const valide = await http()
      .post(`/api/v1/etudiants/${cree.body.id}/valider-secours`)
      .set('Cookie', cookies.RE!)
      .send({ version: cree.body.version })
      .expect(200);
    expect(valide.body.secours.valideLe).toBeTruthy();
    expect(await aValider()).toBe(false);
    expect((await carte())?.compteur ?? 0).toBeLessThan(avant);
  });

  it('quatre yeux (F-08 bis) : GS + RE ne valide pas la saisie de secours qu’il a faite ; un autre RE la valide', async () => {
    const formation = await db.formation.findFirstOrThrow({
      where: { niveau: { code: 'L2' }, annee: { statut: 'OUVERTE' } },
    });
    const saisir = async (cookie: string, lettre: string) =>
      (
        await http()
          .post('/api/v1/etudiants/secours')
          .set('Cookie', cookie)
          .send({
            matricule: `25EM${String(Date.now() % 10000).padStart(4, '0')}${lettre}`,
            noms: 'Mengue',
            prenoms: 'Paul',
            sexe: 'M',
            dateNaissance: '2005-03-01',
            lieuNaissance: 'Ebolowa',
            nationalite: 'Camerounaise',
            formationId: formation.id,
            motif: 'Absent du fichier de reprise (quatre yeux)',
          })
          .expect(201)
      ).body as { id: string; version: number };
    const valider = (e: { id: string; version: number }, cookie: string) =>
      http().post(`/api/v1/etudiants/${e.id}/valider-secours`).set('Cookie', cookie).send({ version: e.version });

    const e = await saisir(cookies.GSRE!, 'Q');
    const refus = await valider(e, cookies.GSRE!).expect(422);
    expect(refus.body).toMatchObject({ code: 'REGLE_METIER', params: { fonction: 'F-08bis' } });
    expect((await db.etudiant.findUniqueOrThrow({ where: { id: e.id } })).secoursValideParId).toBeNull();
    expect((await valider(e, cookies.RE!).expect(200)).body.secours.valideLe).toBeTruthy();
    // Saisie par un autre : le cumul GS + RE valide.
    const f = await saisir(cookies.GS!, 'R');
    await valider(f, cookies.GSRE!).expect(200);
  });
});

// Onglets de la fiche en grande fenêtre (DA-55) : requêtes, moratoires et documents édités d'un étudiant.
describe('É-06 fiche : requêtes, moratoires et documents de l’étudiant (DA-55)', () => {
  const idDe = async (matricule: string) =>
    (await lister('GS', `matricule=${matricule}`).expect(200)).body.elements[0].id as string;

  it('GET /etudiants/{id}/requetes : GS 200, OSE et ENS 403, étudiant inconnu 404', async () => {
    const id = await idDe('26EM0001A');
    const r = await http().get(`/api/v1/etudiants/${id}/requetes`).set('Cookie', cookies.GS!).expect(200);
    expect(Array.isArray(r.body)).toBe(true);
    await http().get(`/api/v1/etudiants/${id}/requetes`).set('Cookie', cookies.OSE!).expect(403);
    await http().get(`/api/v1/etudiants/${id}/requetes`).set('Cookie', cookies.ENS!).expect(403);
    await http()
      .get('/api/v1/etudiants/00000000-0000-4000-8000-000000000000/requetes')
      .set('Cookie', cookies.GS!)
      .expect(404);
  });

  it('GET /etudiants/{id}/resultats : GS et RE 200 (par année), OSE et OSN 403, étudiant inconnu 404', async () => {
    const id = await idDe('26EM0001A');
    const r = await http().get(`/api/v1/etudiants/${id}/resultats`).set('Cookie', cookies.GS!).expect(200);
    expect(Array.isArray(r.body)).toBe(true);
    expect(r.body.length).toBeGreaterThan(0);
    expect(r.body[0]).toMatchObject({
      annee: expect.any(String),
      notesTd: expect.any(Array),
      sessions: expect.any(Array),
    });
    await http().get(`/api/v1/etudiants/${id}/resultats`).set('Cookie', cookies.RE!).expect(200);
    await http().get(`/api/v1/etudiants/${id}/resultats`).set('Cookie', cookies.OSE!).expect(403);
    await http().get(`/api/v1/etudiants/${id}/resultats`).set('Cookie', cookies.OSN!).expect(403);
    await http()
      .get('/api/v1/etudiants/00000000-0000-4000-8000-000000000000/resultats')
      .set('Cookie', cookies.GS!)
      .expect(404);
  });

  it('fiche : historique des blocages (F-69) et des corrections d’identité (F-65) pour GS, absent pour OSE', async () => {
    const id = await idDe('26EM0001A');
    const auteur = await db.utilisateur.findUniqueOrThrow({ where: { identifiant: 'test.etu.gs' } });
    const blocage = await db.blocageEtudiant.create({
      data: {
        etudiantId: id,
        motif: 'Test historique',
        bloqueParId: auteur.id,
        levee: true,
        motifLevee: 'Levée de test',
        leveParId: auteur.id,
        leveLe: new Date(),
      },
    });
    const correction = await db.correctionIdentite.create({
      data: {
        etudiantId: id,
        champ: 'lieuNaissance',
        ancienneValeur: 'EBOLOWA',
        nouvelleValeur: 'EBOLOWA II',
        motif: 'Test historique',
        demandeParId: auteur.id,
        statut: 'REJETEE',
        traiteParId: auteur.id,
        traiteLe: new Date(),
        motifRejet: 'Rejet de test',
      },
    });
    const gs = await http().get(`/api/v1/etudiants/${id}`).set('Cookie', cookies.GS!).expect(200);
    const b = (gs.body.blocages as { id: string; levee: boolean; bloquePar: string | null }[]).find(
      (x) => x.id === blocage.id,
    );
    expect(b).toMatchObject({ levee: true, motifLevee: 'Levée de test' });
    expect(b?.bloquePar).toBeTruthy();
    const c = (gs.body.corrections as { id: string }[]).find((x) => x.id === correction.id);
    expect(c).toMatchObject({ champ: 'lieuNaissance', ancienneValeur: 'EBOLOWA', statut: 'REJETEE' });
    const ose = await http().get(`/api/v1/etudiants/${id}`).set('Cookie', cookies.OSE!).expect(200);
    expect(ose.body.blocages).toBeNull();
    expect(ose.body.corrections).toBeNull();
  });

  it('GET /moratoires?etudiant= : ceux de l’étudiant seulement (GS 200), OSE 403', async () => {
    const id = await idDe('26EM0001A');
    const r = await http().get(`/api/v1/moratoires?etudiant=${id}`).set('Cookie', cookies.GS!).expect(200);
    const matricules = new Set((r.body as { matricule: string }[]).map((m) => m.matricule));
    expect([...matricules].every((m) => m === '26EM0001A')).toBe(true);
    await http().get(`/api/v1/moratoires?etudiant=${id}`).set('Cookie', cookies.OSE!).expect(403);
  });

  it('GET /editions?etudiant= : documents de l’étudiant (GS 200) ; l’opérateur des notes ne voit aucun document étudiant', async () => {
    const id = await idDe('26EM0001A');
    const r = await http().get(`/api/v1/editions?etudiant=${id}`).set('Cookie', cookies.GS!).expect(200);
    expect(
      (r.body as { type: string }[]).every((e) =>
        ['RECU_PAIEMENT', 'CERTIFICAT_SCOLARITE', 'RELEVE_NOTES'].includes(e.type),
      ),
    ).toBe(true);
    const osn = await http().get(`/api/v1/editions?etudiant=${id}`).set('Cookie', cookies.OSN!).expect(200);
    expect(osn.body).toEqual([]);
  });
});
