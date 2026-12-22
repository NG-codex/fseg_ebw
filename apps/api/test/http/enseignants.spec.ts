// É-19 enseignants et affectations aux matières (I1-06b ; F-49, F-67, RG-40) : critères 3 à 7, circuit proposée →
// validée → clôturée / annulée, refus en lot, reprise d'une année sur l'autre, désactivation, périmètre ENS.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { Affectation, Annee, EnseignantDetail, Enseignant, Formation, Maquette } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { ANNEE, semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { nouvelleAnnee } from './parametrage-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
const cookies: Record<string, string> = {};
const http = () => request(app.getHttpServer());
let anneeDuJeu = '';
let ensUtilisateur = '';
let annee: Annee; // année de test, maquette dupliquée de celle du jeu de données
let ngono: EnseignantDetail;
let ateba: EnseignantDetail;

const code = () => `ENS-${String(Date.now() % 1e8).padStart(8, '0')}`;

const creerEnseignant = async (corps: object) => {
  for (;;) {
    const r = await http()
      .post('/api/v1/enseignants')
      .set('Cookie', cookies.GS!)
      .send({ code: code(), ...corps });
    if (r.status === 201) return r.body as EnseignantDetail;
    if (r.status !== 409 || r.body.champ !== 'code') throw new Error(`${r.status} ${JSON.stringify(r.body)}`);
  }
};

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  for (const p of ['GS', 'RF', 'RE', 'ENS']) {
    const id = await preparerCompte(db, `test.ens19.${p.toLowerCase()}`, { profils: [p] });
    if (p === 'ENS') ensUtilisateur = id;
    cookies[p] = await connecter(app, `test.ens19.${p.toLowerCase()}`);
  }
  // Exécutions précédentes : le compte ENS de test n'est plus lié à aucune fiche, ses affectations sont closes.
  await db.affectationEnseignement.updateMany({
    where: { enseignant: { utilisateurId: ensUtilisateur }, statut: { in: ['PROPOSEE', 'VALIDEE'] } },
    data: { statut: 'CLOTUREE', dateFin: new Date() },
  });
  await db.enseignant.updateMany({ where: { utilisateurId: ensUtilisateur }, data: { utilisateurId: null } });
  anneeDuJeu = (await db.anneeAcademique.findUniqueOrThrow({ where: { libelle: ANNEE } })).id;
  annee = await nouvelleAnnee(app, cookies.GS!);
  await http()
    .post(`/api/v1/annees/${annee.id}/dupliquer`)
    .set('Cookie', cookies.GS!)
    .send({ source: anneeDuJeu })
    .expect(200);
  ngono = await creerEnseignant({
    nom: 'Ngôno',
    prenoms: 'Paul',
    grade: 'Maître de conférences',
    telephone: '677421809',
  });
  ateba = await creerEnseignant({ nom: 'Ateba', prenoms: 'Jean', departement: 'Sciences de gestion' });
}, 180_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

const formations = async (anneeId: string) =>
  (await http().get(`/api/v1/formations?annee=${anneeId}`).set('Cookie', cookies.GS!).expect(200)).body as Formation[];
const maquette = async (formationId: string) =>
  (await http().get(`/api/v1/formations/${formationId}/ues`).set('Cookie', cookies.RE!).expect(200)).body as Maquette;
const matiereDe = async (anneeId: string, intitule: string, code: string) => {
  const f = (await formations(anneeId)).find((x) => x.intitule === intitule)!;
  return (await maquette(f.id)).ues.flatMap((u) => u.matieres).find((m) => m.code === code)!;
};
const proposer = (corps: object) => http().post('/api/v1/affectations').set('Cookie', cookies.GS!).send(corps);
const decider = (corps: object, profil = 'RF') =>
  http().post('/api/v1/affectations/valider').set('Cookie', cookies[profil]!).send(corps);

describe('É-19 enseignants (F-49)', () => {
  it('fiche créée par GS ; identifiant unique ; doublon nom + prénoms retrouvé sans accents ; RE en lecture', async () => {
    expect(ngono).toMatchObject({
      nom: 'NGÔNO',
      telephone: '+237677421809',
      actif: true,
      compte: null,
      matieres: 0,
      affectations: [],
    });
    const r = await http()
      .post('/api/v1/enseignants')
      .set('Cookie', cookies.GS!)
      .send({ code: ngono.code, nom: 'Autre', prenoms: 'Personne' })
      .expect(409);
    expect(r.body.message).toBe(`L'identifiant ${ngono.code} est déjà utilisé.`);
    await http().post('/api/v1/enseignants').set('Cookie', cookies.RE!).send({}).expect(403);
    const doublons = (
      await http().get('/api/v1/enseignants?nom=ngono&prenoms=PAUL').set('Cookie', cookies.RE!).expect(200)
    ).body as Enseignant[];
    expect(doublons.map((e) => e.id)).toContain(ngono.id);
    const q = (
      await http()
        .get('/api/v1/enseignants?q=sciences%20de%20gestion&actif=true')
        .set('Cookie', cookies.RF!)
        .expect(200)
    ).body as Enseignant[];
    expect(q.map((e) => e.id)).toContain(ateba.id);
    await http().get(`/api/v1/enseignants/${ngono.id}`).set('Cookie', cookies.ENS!).expect(403);
    await http().get('/api/v1/enseignants/00000000-0000-4000-8000-000000000001').set('Cookie', cookies.GS!).expect(404);
  });

  it('compte ENS lié : inconnu refusé, un compte pour une seule fiche', async () => {
    await http()
      .patch(`/api/v1/enseignants/${ateba.id}`)
      .set('Cookie', cookies.GS!)
      .send({ utilisateurId: '00000000-0000-4000-8000-000000000001', version: ateba.version })
      .expect(422);
    const lie = await http()
      .patch(`/api/v1/enseignants/${ateba.id}`)
      .set('Cookie', cookies.GS!)
      .send({ utilisateurId: ensUtilisateur, version: ateba.version })
      .expect(200);
    expect(lie.body.compte).toMatchObject({ id: ensUtilisateur, identifiant: 'test.ens19.ens' });
    ateba = lie.body as EnseignantDetail;
    await http()
      .patch(`/api/v1/enseignants/${ngono.id}`)
      .set('Cookie', cookies.GS!)
      .send({ utilisateurId: ensUtilisateur, version: ngono.version })
      .expect(409);
    await http()
      .patch(`/api/v1/enseignants/${ngono.id}`)
      .set('Cookie', cookies.GS!)
      .send({ code: ateba.code, version: ngono.version })
      .expect(409);
  });
});

describe('É-19 affectations (F-67, RG-40)', () => {
  let eco3251: Affectation[];

  it('critère 5 : ECO3251, commune à 5 spécialités de L3, case cochée → 5 affectations proposées', async () => {
    const m = await matiereDe(annee.id, 'L3 CCA', 'ECO3251');
    const r = await proposer({
      matiereId: m.id,
      enseignantId: ngono.id,
      role: 'RESPONSABLE',
      volumeHoraire: 36,
      dateDebut: annee.dateDebut,
      etendreAuxSpecialites: true,
    }).expect(201);
    eco3251 = r.body as Affectation[];
    expect(eco3251).toHaveLength(5);
    expect(eco3251.map((a) => a.formation.intitule).sort()).toEqual(['L3 AED', 'L3 CCA', 'L3 EMI', 'L3 IES', 'L3 MSO']);
    expect(eco3251.every((a) => a.statut === 'PROPOSEE' && a.matiere.code === 'ECO3251')).toBe(true);
    await proposer({ matiereId: m.id, enseignantId: ngono.id, role: 'CHARGE_TD', dateDebut: '1999-01-01' }).expect(422);
    await http().post('/api/v1/affectations').set('Cookie', cookies.RF!).send({}).expect(403);
  });

  it('critère 3 : validées par RF (GS ne valide pas) ; un second responsable est refusé avec le nom et la date', async () => {
    await decider({ ids: eco3251.map((a) => a.id), decision: 'VALIDER' }, 'GS').expect(403);
    const v = await decider({ ids: eco3251.map((a) => a.id), decision: 'VALIDER' }).expect(200);
    expect((v.body as Affectation[]).every((a) => a.statut === 'VALIDEE')).toBe(true);
    await decider({ ids: [eco3251[0]!.id], decision: 'VALIDER' }).expect(409);
    const jour = annee.dateDebut.split('-').reverse().join('/');
    const r = await proposer({
      matiereId: eco3251[0]!.matiere.id,
      enseignantId: ateba.id,
      role: 'RESPONSABLE',
      dateDebut: annee.dateDebut,
    }).expect(409);
    expect(r.body).toMatchObject({
      code: 'RESPONSABLE_EXISTANT',
      message: `Cette matière a déjà un responsable (Paul NGÔNO, depuis le ${jour}). Clôturez son affectation pour le remplacer.`,
    });
    // Deux propositions de responsable sur une même matière, validées en lot : la seconde est refusée, rien n'est écrit.
    const autre = await matiereDe(
      annee.id,
      'L1 SEG',
      (await maquette((await formations(annee.id))[0]!.id)).ues[0]!.matieres[0]!.code,
    );
    const a1 = (
      await proposer({
        matiereId: autre.id,
        enseignantId: ngono.id,
        role: 'RESPONSABLE',
        dateDebut: annee.dateDebut,
      }).expect(201)
    ).body[0];
    const a2 = (
      await proposer({
        matiereId: autre.id,
        enseignantId: ateba.id,
        role: 'RESPONSABLE',
        dateDebut: annee.dateDebut,
      }).expect(201)
    ).body[0];
    await decider({ ids: [a1.id, a2.id], decision: 'VALIDER' }).expect(409);
    const restes = (
      await http()
        .get(`/api/v1/affectations?annee=${annee.id}&matiere=${autre.id}`)
        .set('Cookie', cookies.RE!)
        .expect(200)
    ).body as Affectation[];
    expect(restes.map((a) => a.statut)).toEqual(['PROPOSEE', 'PROPOSEE']);
    // Refus en lot : motivé, les affectations sont annulées.
    await decider({ ids: [a1.id, a2.id], decision: 'REFUSER' }).expect(400);
    const refus = await decider({
      ids: [a1.id, a2.id],
      decision: 'REFUSER',
      motif: 'Répartition à revoir en conseil',
    }).expect(200);
    expect((refus.body as Affectation[]).map((a) => [a.statut, a.motif])).toEqual([
      ['ANNULEE', 'Répartition à revoir en conseil'],
      ['ANNULEE', 'Répartition à revoir en conseil'],
    ]);
    await decider({ ids: ['00000000-0000-4000-8000-000000000001'], decision: 'VALIDER' }).expect(404);
  });

  it('critère 7 : la maquette signale les matières sans responsable, sans bloquer', async () => {
    const f = (await formations(annee.id)).find((x) => x.intitule === 'L3 CCA')!;
    const m = await maquette(f.id);
    const total = m.ues.reduce((s, u) => s + u.matieres.length, 0);
    expect(m.sansResponsable).toBe(total - 1);
    expect(m.ues.flatMap((u) => u.matieres).find((x) => x.code === 'ECO3251')!.responsable).toMatchObject({
      enseignantId: ngono.id,
      nom: 'NGÔNO',
    });
    const v = await http().post(`/api/v1/formations/${f.id}/valider-maquette`).set('Cookie', cookies.GS!).expect(200);
    expect(v.body).toMatchObject({ valide: true, sansResponsable: total - 1 });
  });

  it('critère 6 (affectations) : remplacement = clôture datée et motivée, puis nouveau responsable ; jamais supprimée', async () => {
    const a = eco3251[0]!;
    const detail = (
      await http().get(`/api/v1/enseignants/${ngono.id}?annee=${annee.id}`).set('Cookie', cookies.GS!).expect(200)
    ).body as EnseignantDetail;
    expect(detail).toMatchObject({ matieres: 5, volumeHoraire: '180' });
    // Désactivation refusée tant que des affectations sont en cours.
    const refus = await http()
      .patch(`/api/v1/enseignants/${ngono.id}`)
      .set('Cookie', cookies.GS!)
      .send({ actif: false, version: detail.version })
      .expect(422);
    expect(refus.body.message).toBe("Clôturez d'abord les affectations en cours de cet enseignant.");
    const fin = `${annee.dateDebut.slice(0, 4)}-01-15`.replace(/^(\d{4})/, (x) => String(Number(x) + 1));
    await http()
      .post(`/api/v1/affectations/${a.id}/cloturer`)
      .set('Cookie', cookies.GS!)
      .send({ dateFin: '2000-01-01', motif: 'Remplacement de l’enseignant' })
      .expect(422);
    await http()
      .post(`/api/v1/affectations/${a.id}/cloturer`)
      .set('Cookie', cookies.GS!)
      .send({ dateFin: fin, motif: 'Remplacement de l’enseignant', version: 99 })
      .expect(409);
    const close = await http()
      .post(`/api/v1/affectations/${a.id}/cloturer`)
      .set('Cookie', cookies.GS!)
      .send({ dateFin: fin, motif: 'Remplacement de l’enseignant' })
      .expect(200);
    expect(close.body).toMatchObject({ statut: 'CLOTUREE', dateFin: fin, motif: 'Remplacement de l’enseignant' });
    const nouveau = (
      await proposer({ matiereId: a.matiere.id, enseignantId: ateba.id, role: 'RESPONSABLE', dateDebut: fin }).expect(
        201,
      )
    ).body as Affectation[];
    await decider({ ids: nouveau.map((x) => x.id), decision: 'VALIDER' }).expect(200);
    // Annulation motivée : une affectation clôturée ne s'annule plus ; une validée en cours, si.
    await http()
      .post(`/api/v1/affectations/${a.id}/annuler`)
      .set('Cookie', cookies.GS!)
      .send({ motif: 'Erreur de saisie' })
      .expect(409);
    for (const x of eco3251.slice(1))
      await http()
        .post(`/api/v1/affectations/${x.id}/annuler`)
        .set('Cookie', cookies.GS!)
        .send({ motif: 'Erreur de saisie' })
        .expect(200);
    const off = await http()
      .patch(`/api/v1/enseignants/${ngono.id}`)
      .set('Cookie', cookies.GS!)
      .send({ actif: false, version: detail.version })
      .expect(200);
    expect(off.body.actif).toBe(false);
    // Un enseignant désactivé ne reçoit plus d'affectation.
    const inactif = await proposer({
      matiereId: a.matiere.id,
      enseignantId: ngono.id,
      role: 'CHARGE_TD',
      dateDebut: fin,
    }).expect(422);
    expect(inactif.body.message).toBe('Choisissez un enseignant actif.');
    expect(await db.affectationEnseignement.count({ where: { id: { in: eco3251.map((x) => x.id) } } })).toBe(5);
    expect(
      await db.journalAudit.count({
        where: {
          objetId: a.id,
          action: { in: ['AFFECTATION_PROPOSEE', 'AFFECTATION_VALIDEE', 'AFFECTATION_CLOTUREE'] },
        },
      }),
    ).toBe(3);
  });

  it('reprise des affectations de l’année précédente : toutes proposées, sans doublon ; aussi à la duplication', async () => {
    const suivante = await nouvelleAnnee(app, cookies.GS!);
    await http()
      .post(`/api/v1/annees/${suivante.id}/dupliquer`)
      .set('Cookie', cookies.GS!)
      .send({ source: annee.id })
      .expect(200);
    const r = await http()
      .post('/api/v1/affectations/reprendre')
      .set('Cookie', cookies.GS!)
      .send({ anneeSource: annee.id, anneeCible: suivante.id })
      .expect(200);
    expect(r.body.creees).toBeGreaterThanOrEqual(1);
    const reprises = (
      await http().get(`/api/v1/affectations?annee=${suivante.id}`).set('Cookie', cookies.GS!).expect(200)
    ).body as Affectation[];
    expect(reprises.every((a) => a.statut === 'PROPOSEE' && a.dateDebut === suivante.dateDebut)).toBe(true);
    expect(reprises.map((a) => [a.enseignant.id, a.matiere.code, a.formation.intitule])).toContainEqual([
      ateba.id,
      'ECO3251',
      expect.any(String),
    ]);
    const encore = await http()
      .post('/api/v1/affectations/reprendre')
      .set('Cookie', cookies.GS!)
      .send({ anneeSource: annee.id, anneeCible: suivante.id })
      .expect(200);
    expect(encore.body).toMatchObject({ creees: 0 });
    await http()
      .post('/api/v1/affectations/reprendre')
      .set('Cookie', cookies.GS!)
      .send({ anneeSource: annee.id, anneeCible: annee.id })
      .expect(422);
    const troisieme = await nouvelleAnnee(app, cookies.GS!);
    const bilan = await http()
      .post(`/api/v1/annees/${troisieme.id}/dupliquer`)
      .set('Cookie', cookies.GS!)
      .send({ source: annee.id, affectations: true })
      .expect(200);
    expect(bilan.body.affectations).toBe(r.body.creees);
  });
});

describe('É-19 critère 4 : périmètre de l’enseignant tiré de ses affectations validées en cours', () => {
  it('sans affectation : liste d’étudiants vide ; chargé de TD validé : les inscrits de sa matière ; après clôture : plus rien', async () => {
    const etudiants = async () =>
      (await http().get('/api/v1/etudiants?taille=200').set('Cookie', cookies.ENS!).expect(200)).body;
    expect((await etudiants()).total).toBe(0);
    const l1 = (await formations(anneeDuJeu)).find((f) => f.intitule === 'L1 SEG')!;
    const matiere = (await maquette(l1.id)).ues[0]!.matieres[0]!;
    // Un inscrit de L1 dont le programme porte la matière (périmètre tiré du programme, RG-19).
    const inscrit = await db.inscription.findFirstOrThrow({
      where: { formationId: l1.id, programme: { none: { matiereId: matiere.id } } },
    });
    const ligne = await db.ligneProgramme.create({
      data: { inscriptionId: inscrit.id, matiereId: matiere.id, type: 'COURANTE', creeParId: ensUtilisateur },
    });
    const [a] = (
      await proposer({
        matiereId: matiere.id,
        enseignantId: ateba.id,
        role: 'CHARGE_TD',
        groupeTd: 'A',
        dateDebut: '2026-10-01',
      }).expect(201)
    ).body as Affectation[];
    expect((await etudiants()).total).toBe(0); // proposée : pas encore de périmètre
    await decider({ ids: [a!.id], decision: 'VALIDER' }).expect(200);
    const vus = await etudiants();
    expect(vus.elements.map((e: { id: string }) => e.id)).toContain(inscrit.etudiantId);
    expect(vus.elements.every((e: { inscription: { niveau: string } }) => e.inscription.niveau === 'L1')).toBe(true);
    // L'enseignant ne lit que ses propres affectations (périmètre « soi » de F-67).
    const siennes = (
      await http().get(`/api/v1/affectations?annee=${anneeDuJeu}`).set('Cookie', cookies.ENS!).expect(200)
    ).body as Affectation[];
    expect(siennes.length).toBeGreaterThan(0);
    expect(siennes.every((x) => x.enseignant.id === ateba.id)).toBe(true);
    await http()
      .post(`/api/v1/affectations/${a!.id}/cloturer`)
      .set('Cookie', cookies.GS!)
      .send({ dateFin: '2026-12-01', motif: 'Fin de la charge de TD du groupe A' })
      .expect(200);
    expect((await etudiants()).total).toBe(0);
    await db.ligneProgramme.delete({ where: { id: ligne.id } }); // ligne propre à ce test
  });
});
