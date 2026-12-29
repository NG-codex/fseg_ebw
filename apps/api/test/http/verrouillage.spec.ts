// Verrouillage et réouverture d'une session publiée (RG-26, § 5, É-13, DA-67) : acquis créés dans la transaction du
// verrouillage depuis la dernière exécution du calcul, annulés (jamais supprimés) à la réouverture ; idempotence.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const c: Record<string, string> = {};
const ids: Record<string, string> = {};
let sessionId = '';
let etudiantId = '';
let inscriptionId = '';
let matiereId = '';
let ueId = '';
let numero = 0;
const MOTIF = 'Verrouillage après le délai des requêtes';
const http = () => request(app.getHttpServer());
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(`/api/v1${chemin}`).set('Cookie', c[compte]!).send(corps);

// Exécution du calcul de la session : résultats MATIERE et UE validés et leurs acquis à créer (sortie du moteur).
async function execution(session = sessionId): Promise<void> {
  numero += 1;
  const jeuRegles = await db.jeuRegles.findFirstOrThrow({ where: { anneeId: jeu.anneeId } });
  const x = await db.executionCalcul.create({
    data: {
      sessionId: session,
      numero,
      reference: `CALC-${jeu.libelle}-V-${numero}`,
      jeuReglesId: jeuRegles.id,
      empreinteEntrees: 'e',
      empreinteSorties: 's',
      anomalies: [],
      statistiques: [],
      classement: [],
      admisRattrapage: [],
      acquisACreer: [
        {
          inscriptionId,
          niveau: 'MATIERE',
          reference: matiereId,
          code: 'VM1',
          noteFinale: '12.5',
          noteTd: '13',
          creditsAcquis: '4',
        },
        {
          inscriptionId,
          niveau: 'UE',
          reference: ueId,
          code: 'VU1',
          noteFinale: '12.5',
          noteTd: null,
          creditsAcquis: '4',
        },
      ],
      lanceParId: ids.re!,
    },
  });
  for (const [niveau, referenceId] of [
    ['MATIERE', matiereId],
    ['UE', ueId],
  ] as const)
    await db.resultat.create({
      data: {
        inscriptionId,
        sessionId: session,
        executionId: x.id,
        niveau,
        referenceId,
        statut: 'VALIDE',
        noteCalculee: '12.5',
      },
    });
}

const acquis = () => db.acquis.findMany({ where: { etudiantId }, orderBy: [{ creeLe: 'asc' }, { niveau: 'asc' }] });
const version = async () => (await db.session.findUniqueOrThrow({ where: { id: sessionId } })).version;

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  for (const [nom, profils] of Object.entries({
    re: ['RE'],
    rf: ['RF'],
    ose: ['OSE'],
    sj: ['SJ'],
    rerf: ['RE', 'RF'], // cumul permis : quatre yeux sur F-78
  })) {
    ids[nom] = await preparerCompte(db, `verr.${nom}`, { profils });
    c[nom] = await connecter(app, `verr.${nom}`);
  }
  jeu = await creerJeuExamen(db, ids.re!);
  ueId = (
    await db.ue.create({
      data: { formationId: jeu.formationL1, code: 'VU1', intitule: 'UE VU1', semestre: 1, credits: '4' },
    })
  ).id;
  matiereId = (await db.matiere.create({ data: { ueId, code: 'VM1', intitule: 'Matière VM1', credits: '4' } })).id;
  const e = await db.etudiant.create({
    data: {
      matricule: `V${jeu.libelle.slice(3)}A`,
      noms: 'VERROU',
      prenoms: 'Essai',
      dateNaissance: new Date('2004-01-01'),
      lieuNaissance: 'Ebolowa',
      sexe: 'M',
      nationalite: 'Camerounaise',
      origine: 'IMPORT',
    },
  });
  etudiantId = e.id;
  inscriptionId = (
    await db.inscription.create({ data: { etudiantId, formationId: jeu.formationL1, anneeLibelle: jeu.libelle } })
  ).id;
  sessionId = (
    await db.session.create({ data: { anneeId: jeu.anneeId, semestre: 1, type: 'NORMALE', etat: 'PUBLIEE' } })
  ).id;
  await execution();
}, 180_000);

afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

describe('É-13 verrouillage de la session (RG-26) : acquis dans la même transaction', () => {
  it('droits : F-36 V (RE) ; le responsable de la faculté (F-36 L) et l’opérateur sont refusés ; motif obligatoire', async () => {
    await post(`/sessions/${sessionId}/verrouiller`, 'rf', { motif: MOTIF }).expect(403);
    await post(`/sessions/${sessionId}/verrouiller`, 'ose', { motif: MOTIF }).expect(403);
    // Réouverture (F-78) : RE demande (E) sans pouvoir rouvrir ; RF rouvre (V) sans pouvoir demander.
    await post(`/sessions/${sessionId}/rouvrir`, 're', { motif: MOTIF }).expect(403);
    await post(`/sessions/${sessionId}/reouverture/refus`, 're', { motif: MOTIF }).expect(403);
    await post(`/sessions/${sessionId}/reouverture/demande`, 'rf', { motif: MOTIF }).expect(403);
    await post(`/sessions/${sessionId}/reouverture/demande`, 'ose', { motif: MOTIF }).expect(403);
    await post(`/sessions/${sessionId}/reouverture/demande`, 're', {}).expect(400);
    const sansMotif = await post(`/sessions/${sessionId}/verrouiller`, 're', {});
    expect(sansMotif.status).toBe(400);
    expect(await acquis()).toEqual([]);
  });

  it('hors état : la réouverture d’une session publiée est refusée (409 ETAT_SESSION_INVALIDE)', async () => {
    const r = await post(`/sessions/${sessionId}/rouvrir`, 'rf', { motif: MOTIF });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('ETAT_SESSION_INVALIDE');
    const d = await post(`/sessions/${sessionId}/reouverture/demande`, 're', { motif: MOTIF });
    expect([d.status, d.body.code]).toEqual([409, 'ETAT_SESSION_INVALIDE']);
  });

  it('verrouillage : un acquis CALCUL par matière ou UE validée, relié au résultat ; version périmée refusée', async () => {
    const v = await version();
    const perimee = await post(`/sessions/${sessionId}/verrouiller`, 're', { motif: MOTIF, version: v + 5 });
    expect(perimee.status).toBe(409);
    expect(perimee.body.code).toBe('VERSION_PERIMEE');
    const r = await post(`/sessions/${sessionId}/verrouiller`, 're', { motif: MOTIF, version: v }).expect(200);
    expect(r.body.etat).toBe('VERROUILLEE');
    const a = await acquis();
    expect(
      a.map((x) => `${x.niveau} ${x.code} ${x.noteFinale?.toFixed(2)} ${x.creditsAcquis?.toFixed(2)} ${x.origine}`),
    ).toEqual(['MATIERE VM1 12.50 4.00 CALCUL', 'UE VU1 12.50 4.00 CALCUL']);
    expect(a.every((x) => x.resultatId !== null && !x.annule && x.anneeLibelle === jeu.libelle)).toBe(true);
    expect(a[0]!.matiereId).toBe(matiereId);
    expect(a[1]!.ueId).toBe(ueId);
    const histo = await db.historiqueEtatSession.findFirst({ where: { sessionId, action: 'VERROUILLER' } });
    expect(histo).toMatchObject({ etatAvant: 'PUBLIEE', etat: 'VERROUILLEE', motif: MOTIF });
    const journal = await db.journalAudit.findMany({ where: { objetId: sessionId } });
    expect(journal.map((j) => j.action)).toEqual(expect.arrayContaining(['ACQUIS_CREES']));
    const encore = await post(`/sessions/${sessionId}/verrouiller`, 're', { motif: MOTIF });
    expect(encore.status).toBe(409);
  });

  it('réouverture puis nouveau verrouillage : acquis annulés avec motif, jamais supprimés ; aucun doublon actif', async () => {
    const MOTIF_R = 'Requête reçue après le verrouillage';
    await post(`/sessions/${sessionId}/reouverture/demande`, 're', { motif: MOTIF_R }).expect(200);
    const r = await post(`/sessions/${sessionId}/rouvrir`, 'rf', { motif: MOTIF_R }).expect(200);
    expect(r.body.etat).toBe('CALCULEE'); // 8.4-a : une session normale revient à un état de son propre cycle
    let a = await acquis();
    expect(a).toHaveLength(2);
    expect(a.every((x) => x.annule && x.motifAnnulation === MOTIF_R)).toBe(true);
    const journal = await db.journalAudit.findMany({ where: { objetId: sessionId, action: 'ACQUIS_ANNULES' } });
    expect(journal).toHaveLength(1);
    // Retour en PUBLIEE (publication servie par PublicationService) puis recalcul : nouvelle exécution.
    await db.session.update({ where: { id: sessionId }, data: { etat: 'PUBLIEE' } });
    await execution();
    await post(`/sessions/${sessionId}/verrouiller`, 're', { motif: MOTIF }).expect(200);
    a = await acquis();
    expect(a).toHaveLength(4);
    expect(a.filter((x) => !x.annule).map((x) => x.code)).toEqual(['VM1', 'VU1']);
    // Idempotence : un verrouillage rejoué sur la même exécution ne recrée rien.
    await db.session.update({ where: { id: sessionId }, data: { etat: 'PUBLIEE' } });
    await post(`/sessions/${sessionId}/verrouiller`, 're', { motif: MOTIF }).expect(200);
    expect(await acquis()).toHaveLength(4);
  });

  it('rattrapage verrouillé après la session normale : les matières déjà acquises ne sont pas enregistrées deux fois', async () => {
    const actifs = async () => (await acquis()).filter((x) => !x.annule).map((x) => x.code);
    expect(await actifs()).toEqual(['VM1', 'VU1']);
    const rattrapage = await db.session.create({
      data: { anneeId: jeu.anneeId, semestre: 1, type: 'RATTRAPAGE', etat: 'PUBLIEE' },
    });
    await execution(rattrapage.id);
    await post(`/sessions/${rattrapage.id}/verrouiller`, 're', { motif: MOTIF }).expect(200);
    expect(await actifs()).toEqual(['VM1', 'VU1']);
    rattrapageId = rattrapage.id;
  });
});

let rattrapageId = '';
const get = (chemin: string, compte: string) => http().get(`/api/v1${chemin}`).set('Cookie', c[compte]!);
const etat = async (id: string) => (await db.session.findUniqueOrThrow({ where: { id } })).etat;
// Dernière notification d'un type pour la session (les tests précédents en ont créé d'autres).
const notification = (type: string, id: string) =>
  db.notification.findFirst({ where: { type, lien: `/sessions/${id}` }, orderBy: { creeLe: 'desc' } });

describe('É-13 réouverture en deux étapes (RG-14, F-78, quatre yeux) et année clôturée (8.4-a, 8.5-a)', () => {
  const DEMANDE = 'Requête fondée reçue après le verrouillage';

  it('demande (RE), refus motivé (RF) : session toujours verrouillée, demande close, demandeur notifié', async () => {
    expect(await etat(sessionId)).toBe('VERROUILLEE');
    await post(`/sessions/${sessionId}/rouvrir`, 'rf', { motif: DEMANDE }).expect(409); // sans demande en attente
    const d = await post(`/sessions/${sessionId}/reouverture/demande`, 're', { motif: DEMANDE }).expect(200);
    expect(d.body).toMatchObject({ vers: 'CALCULEE', acquis: 2, anneeCloturee: false });
    expect(d.body.demande).toMatchObject({ statut: 'EN_ATTENTE', motif: DEMANDE, demandeParId: ids.re });
    const double = await post(`/sessions/${sessionId}/reouverture/demande`, 're', { motif: DEMANDE });
    expect([double.status, double.body.code]).toEqual([409, 'ETAT_INVALIDE']);
    // Le responsable de la faculté (F-78 V) est prévenu de la demande.
    expect(await notification('REOUVERTURE_DEMANDEE', sessionId)).toMatchObject({
      fonction: 'F-78',
      niveau: 'V',
      cle: 'notifications.reouvertureDemandee',
      params: { motif: DEMANDE, semestre: 1, annee: jeu.libelle },
      creeParId: ids.re,
    });
    const lu = await get(`/sessions/${sessionId}/reouverture/apercu`, 'rf').expect(200);
    expect(lu.body.demande.id).toBe(d.body.demande.id);
    await post(`/sessions/${sessionId}/reouverture/refus`, 'rf', { motif: 'court' }).expect(400);
    const refus = await post(`/sessions/${sessionId}/reouverture/refus`, 'rf', {
      motif: 'Pièce justificative absente',
    });
    expect(refus.status).toBe(200);
    expect(refus.body.demande).toBeNull();
    expect(await etat(sessionId)).toBe('VERROUILLEE');
    const close = await db.demandeReouverture.findUniqueOrThrow({ where: { id: d.body.demande.id } });
    expect(close).toMatchObject({
      statut: 'REFUSEE',
      decisionParId: ids.rf,
      motifDecision: 'Pièce justificative absente',
    });
    expect(await notification('REOUVERTURE_REFUSEE', sessionId)).toMatchObject({
      destinataireId: ids.re,
      creeParId: ids.rf,
    });
    expect(await db.journalAudit.count({ where: { objetId: d.body.demande.id } })).toBe(2);
  });

  it('quatre yeux : le demandeur ne rouvre ni ne refuse sa propre demande, même avec le droit V', async () => {
    await post(`/sessions/${sessionId}/reouverture/demande`, 'rerf', { motif: DEMANDE }).expect(200);
    for (const route of ['rouvrir', 'reouverture/refus']) {
      const r = await post(`/sessions/${sessionId}/${route}`, 'rerf', { motif: DEMANDE });
      expect([route, r.status, r.body.code]).toEqual([route, 422, 'REGLE_METIER']);
    }
    expect(await etat(sessionId)).toBe('VERROUILLEE');
    await post(`/sessions/${sessionId}/reouverture/refus`, 'rf', { motif: 'Demande déposée par erreur' }).expect(200);
  });

  it('session normale rouverte : CALCULEE, fermée au jury (RG-10), mode de calcul et publication de son cycle', async () => {
    await post(`/sessions/${sessionId}/reouverture/demande`, 're', { motif: DEMANDE }).expect(200);
    const r = await post(`/sessions/${sessionId}/rouvrir`, 'rf', { motif: DEMANDE }).expect(200);
    expect(r.body.etat).toBe('CALCULEE');
    expect(r.body.actionsPermises).toEqual(expect.arrayContaining(['CALCULER', 'DEMANDER_PUBLICATION', 'PUBLIER']));
    expect(r.body.actionsPermises).not.toContain('SAISIR_DECISIONS');
    expect(r.body.actionsPermises).not.toContain('EDITER_PV_PROVISOIRE');
    const histo = await db.historiqueEtatSession.findFirst({
      where: { sessionId, action: 'ROUVRIR' },
      orderBy: { le: 'desc' },
    });
    expect(histo).toMatchObject({ etatAvant: 'VERROUILLEE', etat: 'CALCULEE', parId: ids.rf });
    expect(await notification('REOUVERTURE_VALIDEE', sessionId)).toMatchObject({
      destinataireId: ids.re,
      creeParId: ids.rf,
    });
    // Décision du jury sur la session normale rouverte : refusée (422), aucune décision enregistrée.
    const decision = await post(`/sessions/${sessionId}/decisions`, 'sj', {
      portee: 'MATIERE',
      referenceId: matiereId,
      borneInferieure: '0',
      borneSuperieure: '0.25',
      noteAttribuee: '0.25',
      dateJury: '2026-12-28',
      motif: 'Décision d’essai sur une session normale',
    });
    expect([decision.status, decision.body.code]).toEqual([422, 'REGLE_METIER']);
    expect(await db.decisionJury.count({ where: { sessionId } })).toBe(0);
    for (const [route, compte] of [
      ['pv-provisoire', 're'],
      ['deliberer', 'sj'],
    ] as const)
      expect([route, (await post(`/sessions/${sessionId}/${route}`, compte, { motif: DEMANDE })).status]).toEqual([
        route,
        422,
      ]);
    // Retour au verrouillage pour la suite.
    await db.session.update({ where: { id: sessionId }, data: { etat: 'VERROUILLEE' } });
  });

  it('rattrapage rouvert : DELIBEREE (le jury garde la main) ; publication jamais depuis CALCULEE (7.2-a)', async () => {
    expect(await etat(rattrapageId)).toBe('VERROUILLEE');
    const a = await post(`/sessions/${rattrapageId}/reouverture/demande`, 're', { motif: DEMANDE }).expect(200);
    expect(a.body.vers).toBe('DELIBEREE');
    const r = await post(`/sessions/${rattrapageId}/rouvrir`, 'rf', { motif: DEMANDE }).expect(200);
    expect(r.body.etat).toBe('DELIBEREE');
    expect(r.body.actionsPermises).toEqual(expect.arrayContaining(['SAISIR_DECISIONS', 'DEMANDER_PUBLICATION']));
    // Rattrapage calculé (avant PV provisoire et délibération) : ni demande de publication ni publication.
    await db.session.update({ where: { id: rattrapageId }, data: { etat: 'CALCULEE' } });
    for (const [route, compte] of [
      ['publication/demande', 're'],
      ['publier', 'rf'],
    ] as const) {
      const x = await post(`/sessions/${rattrapageId}/${route}`, compte, { motif: DEMANDE });
      expect([route, x.status, x.body.code]).toEqual([route, 409, 'ETAT_SESSION_INVALIDE']);
    }
    const lue = await get(`/sessions/${rattrapageId}`, 're').expect(200);
    expect(lue.body.actionsPermises).not.toContain('PUBLIER');
    expect(lue.body.actionsPermises).not.toContain('DEMANDER_PUBLICATION');
    expect(lue.body.actionsPermises).toContain('EDITER_PV_PROVISOIRE');
    await db.session.update({ where: { id: rattrapageId }, data: { etat: 'VERROUILLEE' } });
  });

  it('année clôturée : demande et réouverture refusées (422), refus d’une demande restée en attente permis', async () => {
    await post(`/sessions/${rattrapageId}/reouverture/demande`, 're', { motif: DEMANDE }).expect(200);
    const statut = (await db.anneeAcademique.findUniqueOrThrow({ where: { id: jeu.anneeId } })).statut;
    await db.anneeAcademique.update({ where: { id: jeu.anneeId }, data: { statut: 'CLOTUREE' } });
    try {
      const rouvrir = await post(`/sessions/${rattrapageId}/rouvrir`, 'rf', { motif: DEMANDE });
      expect([rouvrir.status, rouvrir.body.code]).toEqual([422, 'REGLE_METIER']);
      expect(rouvrir.body.message).toContain(jeu.libelle);
      expect(await etat(rattrapageId)).toBe('VERROUILLEE');
      const apercu = await get(`/sessions/${rattrapageId}/reouverture/apercu`, 're').expect(200);
      expect(apercu.body.anneeCloturee).toBe(true);
      const lue = await get(`/sessions/${sessionId}`, 're').expect(200);
      expect(lue.body.etat).toBe('VERROUILLEE');
      expect(lue.body.actionsPermises).not.toContain('DEMANDER_REOUVERTURE');
      expect(lue.body.actionsPermises).not.toContain('ROUVRIR');
      await post(`/sessions/${rattrapageId}/reouverture/refus`, 'rf', { motif: 'Année clôturée entre-temps' }).expect(
        200,
      );
      const demande = await post(`/sessions/${sessionId}/reouverture/demande`, 're', { motif: DEMANDE });
      expect([demande.status, demande.body.code]).toEqual([422, 'REGLE_METIER']);
      expect(demande.body.message).toContain('clôturée');
      expect(await db.demandeReouverture.count({ where: { sessionId, statut: 'EN_ATTENTE' } })).toBe(0);
    } finally {
      await db.anneeAcademique.update({ where: { id: jeu.anneeId }, data: { statut } });
    }
  });
});
