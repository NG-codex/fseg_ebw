// É-08 autorisations à composer et É-25 moratoires (I1-09), sur le jeu de données de développement : ses
// situations de paiement sont choisies pour ces cas (apps/api/src/seed/etudiants.ts).
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { LigneAutorisation } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { AnneesService } from '../../src/parametrage/annees.service.js';
import { semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
let gs = '';
let rf = '';
let gsrf = ''; // cumul GS + RF : saisit (E) et valide (V) F-61
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  await preparerCompte(db, 'test.gs', { profils: ['GS'] });
  await preparerCompte(db, 'test.rf', { profils: ['RF'] });
  await preparerCompte(db, 'test.gsrf', { profils: ['GS', 'RF'] });
  gs = await connecter(app, 'test.gs');
  rf = await connecter(app, 'test.rf');
  gsrf = await connecter(app, 'test.gsrf');
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

async function autorisations(semestre: 1 | 2): Promise<Map<string, LigneAutorisation>> {
  const r = await http().get(`/api/v1/autorisations?semestre=${semestre}`).set('Cookie', gs).expect(200);
  return new Map((r.body.elements as LigneAutorisation[]).map((l) => [l.matricule, l]));
}

describe('É-08 autorisations à composer (RG-08, RG-09, RG-29, RG-52)', () => {
  it('seuil du jeu de règles en vigueur et compteurs', async () => {
    const r = await http().get('/api/v1/autorisations?semestre=1').set('Cookie', gs).expect(200);
    expect(r.body).toMatchObject({ semestre: 1, seuil: 25000 });
    expect(r.body.inscrits).toBeGreaterThanOrEqual(60);
    expect(r.body.autorises + r.body.nonAutorises).toBe(r.body.inscrits);
  });

  it('droits payés en une fois, en une tranche, en deux reçus cumulés (E10), avec un reçu annulé (E11)', async () => {
    const [s1, s2] = [await autorisations(1), await autorisations(2)];
    expect(s1.get('26EM0001A')).toMatchObject({ autorise: true, totalDroits: 50000 });
    expect(s2.get('26EM0001A')?.autorise).toBe(true);
    expect(s1.get('26EM0017A')).toMatchObject({ autorise: true, totalDroits: 25000 });
    expect(s2.get('26EM0017A')).toMatchObject({ autorise: false, resteAPayer: 25000, motifs: ['DROITS'] });
    expect(s1.get('26EM0029A')).toMatchObject({ autorise: true, totalDroits: 25000 });
    expect(s2.get('26EM0033A')).toMatchObject({ autorise: false, totalDroits: 25000 }); // E11
    expect(s1.get('26EM0035A')).toMatchObject({ autorise: false, resteAPayer: 25000 });
  });

  it('frais de l’année non payés : motif PREINSCRIPTION (nouveau) ou FRAIS_MEDICAUX (ancien) — RG-52', async () => {
    const s1 = await autorisations(1);
    expect(s1.get('26EM0006A')).toMatchObject({ autorise: false, motifs: ['PREINSCRIPTION'] });
    expect(s1.get('24EM0016A')).toMatchObject({ autorise: false, motifs: ['FRAIS_MEDICAUX'] });
  });

  it('moratoire validé : autorisé avec sa référence ; non validé : non autorisé, moratoire signalé (É-08 critères 4 et 5)', async () => {
    const s1 = await autorisations(1);
    expect(s1.get('26EM0038A')).toMatchObject({ autorise: true, motifs: ['DROITS'], moratoire: { valide: true } });
    expect(s1.get('26EM0040A')).toMatchObject({ autorise: false, moratoire: { valide: false } });
  });

  it('filtre par niveau et spécialité', async () => {
    const r = await http()
      .get('/api/v1/autorisations?semestre=1&niveau=L3&specialite=CCA')
      .set('Cookie', gs)
      .expect(200);
    expect(r.body.elements.length).toBeGreaterThan(0);
    expect(r.body.elements.every((l: LigneAutorisation) => l.niveau === 'L3' && l.specialite === 'CCA')).toBe(true);
  });

  it('semestre invalide : 400 VALIDATION sur le champ semestre', async () => {
    const r = await http().get('/api/v1/autorisations?semestre=3').set('Cookie', gs).expect(400);
    expect(r.body).toMatchObject({ code: 'VALIDATION', champ: 'semestre' });
  });
});

describe('É-07 inscription sans règles d’évaluation en vigueur', () => {
  it('refusée (422) sans rien enregistrer', async () => {
    const formation = await db.formation.findFirstOrThrow({ where: { annee: { statut: 'OUVERTE' } } });
    const etudiant = await db.etudiant.create({
      data: {
        matricule: '25EM7788A',
        noms: 'SANS REGLES',
        prenoms: 'Essai',
        dateNaissance: new Date('2004-01-01'),
        lieuNaissance: 'Ebolowa',
        sexe: 'F',
        nationalite: 'Camerounaise',
        origine: 'IMPORT',
      },
    });
    const annees = app.get(AnneesService);
    annees.jeuReglesEnVigueur = () => Promise.resolve(null);
    const r = await http()
      .post('/api/v1/inscriptions')
      .set('Cookie', gs)
      .send({ etudiantId: etudiant.id, formationId: formation.id });
    Reflect.deleteProperty(annees, 'jeuReglesEnVigueur'); // la méthode de la classe reprend
    expect(r.status).toBe(422);
    expect(await db.inscription.count({ where: { etudiantId: etudiant.id } })).toBe(0);
  });
});

// Session couverte par les demandes de test (RG-61) : une session de l'année de l'inscription, créée au besoin.
async function sessionDe(inscriptionId: string): Promise<string> {
  const i = await db.inscription.findUniqueOrThrow({ where: { id: inscriptionId }, include: { formation: true } });
  const existante = await db.session.findFirst({
    where: { anneeId: i.formation.anneeId, etat: { notIn: ['PUBLIEE', 'VERROUILLEE'] } },
  });
  if (existante) return existante.id;
  return (
    await db.session.upsert({
      where: { anneeId_semestre_type: { anneeId: i.formation.anneeId, semestre: 1, type: 'RATTRAPAGE' } },
      update: {},
      create: { anneeId: i.formation.anneeId, semestre: 1, type: 'RATTRAPAGE' },
    })
  ).id;
}

async function pieces(): Promise<string[]> {
  return (await db.pieceMoratoire.findMany({ where: { active: true } })).map((p) => p.id);
}

describe('É-25 moratoires (RG-29, RG-61)', () => {
  it('demande créée par GS avec une référence automatique → en attente, sans effet ; validée par RF avec motif → autorisé ; annulée → plus autorisé ; tout journalisé', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0036A' } } });
    const echeance = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
    const saisie = {
      sessionId: await sessionDe(inscription.id),
      pieces: (await pieces()).slice(0, 2),
      montantAAtteindre: 50000,
      echeance,
      motif: 'Difficultés familiales, dossier déposé',
    };

    // RF ne saisit pas (droit V seulement) ; GS saisit.
    await http().post(`/api/v1/inscriptions/${inscription.id}/moratoires`).set('Cookie', rf).send(saisie).expect(403);
    const cree = await http()
      .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
      .set('Cookie', gs)
      .send(saisie)
      .expect(201);
    expect(cree.body).toMatchObject({ statut: 'EN_ATTENTE', matricule: '26EM0036A', validePar: null });
    expect(cree.body.reference).toMatch(/-MOR-\d{4}-\d{4}$/);
    expect(cree.body.pieces).toHaveLength(2);
    // Une seule demande en cours par session : la seconde est refusée.
    expect(
      (
        await http()
          .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
          .set('Cookie', gs)
          .send(saisie)
          .expect(422)
      ).body.champ,
    ).toBe('sessionId');
    expect((await autorisations(1)).get('26EM0036A')?.moratoire?.valide).not.toBe(true); // É-25 critère 1

    // GS ne valide pas ; RF valide, avec un motif et la version lue (absente → 400).
    await http()
      .post(`/api/v1/moratoires/${cree.body.id}/valider`)
      .set('Cookie', gs)
      .send({ motif: 'Pièces vérifiées et conformes', version: cree.body.version })
      .expect(403);
    await http().post(`/api/v1/moratoires/${cree.body.id}/valider`).set('Cookie', rf).send({}).expect(400);
    await http()
      .post(`/api/v1/moratoires/${cree.body.id}/valider`)
      .set('Cookie', rf)
      .send({ version: cree.body.version })
      .expect(400);
    const valide = await http()
      .post(`/api/v1/moratoires/${cree.body.id}/valider`)
      .set('Cookie', rf)
      .send({ motif: 'Pièces vérifiées et conformes', version: cree.body.version })
      .expect(200);
    expect(valide.body).toMatchObject({
      statut: 'ACTIF',
      version: cree.body.version + 1,
      motifValidation: 'Pièces vérifiées et conformes',
    });
    expect(valide.body.validePar).toBeTruthy();

    // Version périmée, puis transition impossible (refuser un moratoire déjà validé).
    await http()
      .post(`/api/v1/moratoires/${cree.body.id}/annuler`)
      .set('Cookie', rf)
      .send({ motif: 'Annulation de test', version: cree.body.version })
      .expect(409);
    expect(
      (
        await http()
          .post(`/api/v1/moratoires/${cree.body.id}/refuser`)
          .set('Cookie', rf)
          .send({ motif: 'Refus de test tardif', version: valide.body.version })
          .expect(409)
      ).body.code,
    ).toBe('ETAT_INVALIDE');

    const annule = await http()
      .post(`/api/v1/moratoires/${cree.body.id}/annuler`)
      .set('Cookie', rf)
      .send({ motif: 'Décision rapportée par le Doyen', version: valide.body.version })
      .expect(200);
    expect(annule.body).toMatchObject({ statut: 'ANNULE', motifStatut: 'Décision rapportée par le Doyen' });

    const actions = (await db.journalAudit.findMany({ where: { objetId: cree.body.id }, orderBy: { id: 'asc' } })).map(
      (l) => l.action,
    );
    expect(actions).toEqual(['MORATOIRE_DEMANDE', 'MORATOIRE_VALIDE', 'MORATOIRE_ANNULE']);
  });

  it('RG-61 échéance passée, pièce inconnue ou aucune pièce : refusées', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0036A' } } });
    const base = {
      sessionId: await sessionDe(inscription.id),
      pieces: (await pieces()).slice(0, 1),
      montantAAtteindre: 25000,
      echeance: '2099-12-31',
      motif: 'Vérification des contrôles',
    };
    const post = (corps: object) =>
      http().post(`/api/v1/inscriptions/${inscription.id}/moratoires`).set('Cookie', gs).send(corps);
    expect((await post({ ...base, echeance: '2020-11-01' }).expect(400)).body.champ).toBe('echeance');
    expect((await post({ ...base, pieces: [] }).expect(400)).body.champ).toBe('pieces');
    expect((await post({ ...base, pieces: ['00000000-0000-4000-8000-000000000000'] }).expect(422)).body.champ).toBe(
      'pieces',
    );
  });

  it('RG-61 montant à atteindre supérieur aux droits de l’année (50 000 FCFA) : refusé, rien n’est créé (6.4-b)', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0036A' } } });
    const avant = await db.moratoire.count({ where: { inscriptionId: inscription.id } });
    const r = await http()
      .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
      .set('Cookie', gs)
      .send({
        sessionId: await sessionDe(inscription.id),
        pieces: (await pieces()).slice(0, 1),
        montantAAtteindre: 60000,
        echeance: '2099-12-31',
        motif: 'Montant supérieur aux droits',
      })
      .expect(422);
    expect(r.body).toMatchObject({ code: 'REGLE_METIER', champ: 'montantAAtteindre', params: { total: 50000 } });
    expect(r.body.message).toContain('50000');
    expect(await db.moratoire.count({ where: { inscriptionId: inscription.id } })).toBe(avant);
  });

  it('refus motivé par RF d’une demande en attente ; liste filtrée par statut', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0037A' } } });
    const cree = await http()
      .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
      .set('Cookie', gs)
      .send({
        sessionId: await sessionDe(inscription.id),
        pieces: (await pieces()).slice(0, 1),
        montantAAtteindre: 40000,
        echeance: '2099-06-30',
        motif: 'Demande à refuser pour le test',
      })
      .expect(201);
    const refuse = await http()
      .post(`/api/v1/moratoires/${cree.body.id}/refuser`)
      .set('Cookie', rf)
      .send({ motif: 'Pièces justificatives absentes', version: cree.body.version })
      .expect(200);
    expect(refuse.body.statut).toBe('REFUSE');
    const liste = await http().get('/api/v1/moratoires?statut=REFUSE').set('Cookie', rf).expect(200);
    expect(liste.body.some((m: { id: string }) => m.id === cree.body.id)).toBe(true);
  });

  it('pièce jointe (É-25) : PDF ou image déposé par GS, lu par RF, jamais par un profil sans F-61 ; demande close : 409', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0036A' } } });
    const cree = await http()
      .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
      .set('Cookie', gs)
      .send({
        sessionId: await sessionDe(inscription.id),
        pieces: (await pieces()).slice(0, 1),
        montantAAtteindre: 30000,
        echeance: '2099-06-30',
        motif: 'Dossier scanné à joindre',
      })
      .expect(201);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    const joindre = (cookie: string, contenu: Buffer, nom: string) =>
      http()
        .post(`/api/v1/moratoires/${cree.body.id}/pieces-jointes`)
        .set('Cookie', cookie)
        .attach('fichier', contenu, nom);

    await joindre(rf, png, 'dossier.png').expect(403); // F-61 V sans E
    const r = await joindre(gs, png, 'dossier.png').expect(201);
    expect(r.body.piecesJointes).toEqual([
      expect.objectContaining({ nomFichier: 'dossier.png', typeMime: 'image/png', taille: png.length }),
    ]);
    expect((await joindre(gs, Buffer.from('pas un PDF'), 'dossier.pdf').expect(422)).body.champ).toBe('fichier');
    const pieceId = r.body.piecesJointes[0].id as string;
    const lu = await http()
      .get(`/api/v1/moratoires/${cree.body.id}/pieces-jointes/${pieceId}`)
      .set('Cookie', rf)
      .expect(200);
    expect(lu.headers['content-type']).toContain('image/png');
    expect(Buffer.compare(lu.body as Buffer, png)).toBe(0);
    await preparerCompte(db, 'test.ose', { profils: ['OSE'] });
    const ose = await connecter(app, 'test.ose');
    await http().get(`/api/v1/moratoires/${cree.body.id}/pieces-jointes/${pieceId}`).set('Cookie', ose).expect(403);
    const journal = await db.journalAudit.findFirst({
      where: { objetId: cree.body.id, action: 'MORATOIRE_PIECE_JOINTE_DEPOSEE' },
    });
    expect(journal).not.toBeNull();

    // Demande refusée : close, on n'y joint plus rien.
    await http()
      .post(`/api/v1/moratoires/${cree.body.id}/refuser`)
      .set('Cookie', rf)
      .send({ motif: 'Fin du test des pièces jointes', version: r.body.version })
      .expect(200);
    await joindre(gs, png, 'autre.png').expect(409);
  });

  it('quatre yeux (F-61) : GS + RF ne valide, ne refuse ni n’annule la demande qu’il a saisie', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0037A' } } });
    const sessionId = await sessionDe(inscription.id);
    const piece = (await pieces()).slice(0, 1);
    const saisir = async (cookie: string) =>
      (
        await http()
          .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
          .set('Cookie', cookie)
          .send({ sessionId, pieces: piece, montantAAtteindre: 10000, echeance: '2099-06-30', motif: 'Quatre yeux' })
          .expect(201)
      ).body as { id: string; version: number };
    const action = (id: string, verbe: string, cookie: string, version: number) =>
      http()
        .post(`/api/v1/moratoires/${id}/${verbe}`)
        .set('Cookie', cookie)
        .send({ motif: 'Contrôle des quatre yeux', version });

    const m = await saisir(gsrf);
    const refus = await action(m.id, 'valider', gsrf, m.version).expect(422);
    expect(refus.body).toMatchObject({ code: 'REGLE_METIER', params: { fonction: 'F-61' } });
    expect(refus.body.message).toContain('quatre yeux');
    await action(m.id, 'refuser', gsrf, m.version).expect(422);
    const valide = (await action(m.id, 'valider', rf, m.version).expect(200)).body;
    await action(m.id, 'annuler', gsrf, valide.version).expect(422);
    expect((await action(m.id, 'annuler', rf, valide.version).expect(200)).body.statut).toBe('ANNULE');

    // Saisie par un autre : le cumul GS + RF valide et annule.
    const autre = await saisir(gs);
    const v = (await action(autre.id, 'valider', gsrf, autre.version).expect(200)).body;
    expect((await action(autre.id, 'annuler', gsrf, v.version).expect(200)).body.statut).toBe('ANNULE');
  });

  it('RG-61 pièces du dossier : lues par F-61 L, ajoutées et désactivées par GS (F-80 E), jamais par RF ; journalisé', async () => {
    await http().get('/api/v1/moratoires/pieces').set('Cookie', rf).expect(200);
    await http().post('/api/v1/moratoires/pieces').set('Cookie', rf).send({ libelle: 'Pièce RF' }).expect(403);
    const cree = await http()
      .post('/api/v1/moratoires/pieces')
      .set('Cookie', gs)
      .send({ libelle: `Attestation ${Date.now()}`, libelleEn: 'Certificate' })
      .expect(201);
    expect(cree.body).toMatchObject({ active: true, version: 1 });
    const desactivee = await http()
      .patch(`/api/v1/moratoires/pieces/${cree.body.id}`)
      .set('Cookie', gs)
      .send({ libelle: cree.body.libelle, active: false, version: 1 })
      .expect(200);
    expect(desactivee.body).toMatchObject({ active: false, version: 2 });
    await http()
      .patch(`/api/v1/moratoires/pieces/${cree.body.id}`)
      .set('Cookie', gs)
      .send({ libelle: cree.body.libelle, active: true, version: 1 })
      .expect(409);
    const actions = (await db.journalAudit.findMany({ where: { objetId: cree.body.id } })).map((l) => l.action);
    expect(actions).toEqual(['PIECE_MORATOIRE_CREEE', 'PIECE_MORATOIRE_MODIFIEE']);
  });
});

describe('É-07 annulations de reçu en attente et rappel de la fenêtre d’inscription (5.7-a, 8.9-a)', () => {
  it('GET /paiements/annulations (F-13 V) : demandes en attente, les plus anciennes d’abord ; 403 sans le droit', async () => {
    const paiement = await db.paiement.findFirstOrThrow({
      where: { statut: 'VALIDE', annulationDemandeeLe: null, inscription: { etudiant: { matricule: '26EM0001A' } } },
      include: { inscription: { include: { etudiant: true } } },
    });
    await http()
      .post(`/api/v1/paiements/${paiement.id}/annuler`)
      .set('Cookie', gs)
      .send({ motif: 'Reçu saisi deux fois par erreur', version: paiement.version })
      .expect(200);
    await http().get('/api/v1/paiements/annulations').set('Cookie', gs).expect(403);
    const r = await http().get('/api/v1/paiements/annulations').set('Cookie', rf).expect(200);
    const ligne = r.body.find((a: { paiement: { id: string } }) => a.paiement.id === paiement.id);
    expect(ligne).toMatchObject({
      inscriptionId: paiement.inscriptionId,
      matricule: '26EM0001A',
      paiement: { annulationEnAttente: true, motifAnnulation: 'Reçu saisi deux fois par erreur' },
    });
    expect(ligne.demandeParNom).not.toBeNull();
    const dates = r.body.map((a: { demandeLe: string }) => a.demandeLe);
    expect([...dates].sort()).toEqual(dates);
    // Refus depuis la liste : la demande en sort, le reçu reste valide.
    const lu = await db.paiement.findUniqueOrThrow({ where: { id: paiement.id } });
    await http()
      .post(`/api/v1/paiements/${paiement.id}/refuser-annulation`)
      .set('Cookie', rf)
      .send({ motif: 'Reçu conforme au relevé bancaire', version: lu.version })
      .expect(200);
    const apres = await http().get('/api/v1/paiements/annulations').set('Cookie', rf).expect(200);
    expect(apres.body.some((a: { paiement: { id: string } }) => a.paiement.id === paiement.id)).toBe(false);
  });

  it('GET /inscriptions/rappel/{etudiantId} (F-11 E) : dernière année, crédits, liste d’admis et arriéré ; 403 sans le droit', async () => {
    const etudiant = await db.etudiant.findFirstOrThrow({ where: { matricule: '26EM0001A' } });
    await http().get(`/api/v1/inscriptions/rappel/${etudiant.id}`).set('Cookie', rf).expect(403);
    await http().get('/api/v1/inscriptions/rappel/00000000-0000-4000-8000-000000000000').set('Cookie', gs).expect(404);
    // Étudiant de l'année ouverte sans année antérieure : rien à rappeler.
    const r = await http().get(`/api/v1/inscriptions/rappel/${etudiant.id}`).set('Cookie', gs).expect(200);
    expect(r.body).toEqual({ precedente: null, arrieres: 0 });
    // Une année antérieure (reprise), droits impayés et bilan annuel : rappelés tels quels.
    const ouverte = await db.anneeAcademique.findFirstOrThrow({ where: { statut: 'OUVERTE' } });
    const debut = Number(ouverte.libelle.slice(0, 4)) - 1;
    const libelle = `${debut}-${debut + 1}`;
    const ancienne =
      (await db.anneeAcademique.findUnique({ where: { libelle } })) ??
      (await db.anneeAcademique.create({
        data: {
          libelle,
          dateDebut: new Date(`${debut}-10-01`),
          dateFin: new Date(`${debut + 1}-09-30`),
          statut: 'CLOTUREE',
        },
      }));
    const formation = await db.formation.findFirstOrThrow({
      where: { anneeId: ouverte.id },
      select: { niveauId: true, filiereId: true, specialiteId: true },
    });
    const f =
      (await db.formation.findFirst({ where: { anneeId: ancienne.id, ...formation } })) ??
      (await db.formation.create({ data: { anneeId: ancienne.id, ...formation } }));
    const e = await db.etudiant.create({
      data: {
        matricule: `25EM${String(Math.floor(Math.random() * 9000) + 1000)}R`,
        noms: 'RAPPEL',
        prenoms: 'Essai',
        dateNaissance: new Date('2004-01-01'),
        lieuNaissance: 'Ebolowa',
        sexe: 'F',
        nationalite: 'Camerounaise',
        origine: 'IMPORT',
      },
    });
    await db.inscription.create({ data: { etudiantId: e.id, formationId: f.id, anneeLibelle: libelle } });
    const rappel = await http().get(`/api/v1/inscriptions/rappel/${e.id}`).set('Cookie', gs).expect(200);
    expect(rappel.body.precedente).toMatchObject({
      annee: libelle,
      creditsAcquis: null,
      decisionJury: false,
      listeAdmis: false,
    });
    expect(rappel.body.arrieres).toBe(50000);
  });
});
