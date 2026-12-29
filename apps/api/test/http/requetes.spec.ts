// Requêtes des étudiants (É-16, F-37 à F-39, RG-15, W-08) : enregistrement sur session publiée, délai, traitement
// motivé, version et habilitations ; une requête fondée avec une note crée une nouvelle version de la note d'examen
// (l'ancienne est conservée) et recalcule la session par le moteur, dans la même transaction ; documents à rééditer ;
// verrouillage refusé avant la date limite des requêtes ou tant qu'une requête reste à traiter.
// Jeu propre : une UE du semestre 1 à une matière sans TD (QM1), deux étudiants (A noté 8, B noté 12), session calculée
// par la route du calcul puis placée à l'état PUBLIEE (le circuit de publication est testé ailleurs).
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const c: Record<string, string> = {};
const ids: Record<string, string> = {};
const ins: Record<string, string> = {};
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;
const COMPTES: Record<string, string[]> = { gs: ['GS'], re: ['RE'], rf: ['RF'], ose: ['OSE'] };
const motif = 'Note de TD absente du relevé de notes';
const MOTIF_VERROU = 'Verrouillage après le délai des requêtes';

let sessionId = '';
let matiereId = '';
let autreMatiereId = '';
let epreuveId = '';

const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);
const nouvelle = (compte = 'gs', inscriptionId = ins.A!) =>
  post('/requetes', compte, { inscriptionId, sessionId, matiereId, motif });
const traiter = (id: string, compte: string, corps: object) => post(`/requetes/${id}/traiter`, compte, corps);
const session = () => db.session.findUniqueOrThrow({ where: { id: sessionId } });

async function copie(inscriptionId: string, numero: string, note: string) {
  const x = await db.copie.create({
    data: { epreuveId, inscriptionId, numeroAnonymat: numero, matriculeSaisi: inscriptionId, creeParId: ids.ose! },
  });
  await db.noteExamen.create({ data: { copieId: x.id, version: 1, presence: 'PRESENT', note, auteurId: ids.ose! } });
}

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  for (const [nom, profils] of Object.entries(COMPTES)) {
    ids[nom] = await preparerCompte(db, `rq.${nom}`, { profils });
    c[nom] = await connecter(app, `rq.${nom}`);
  }
  jeu = await creerJeuExamen(db, ids.re!);
  const ue = await db.ue.create({
    data: { formationId: jeu.formationL1, code: 'QU1', intitule: 'UE QU1', semestre: 1, credits: '6' },
  });
  const matiere = (code: string) =>
    db.matiere.create({
      data: { ueId: ue.id, code, intitule: `Matière ${code}`, credits: '3', avecTd: false, poidsEe: 100, poidsTd: 0 },
    });
  matiereId = (await matiere('QM1')).id;
  autreMatiereId = (await matiere('QM2')).id;
  const suffixe = jeu.libelle.slice(3);
  for (const k of ['A', 'B']) {
    const e = await db.etudiant.create({
      data: {
        matricule: `Q${suffixe}${k}`,
        noms: `REQUETE${k}`,
        prenoms: 'Essai',
        dateNaissance: new Date('2004-01-01'),
        lieuNaissance: 'Ebolowa',
        sexe: 'F',
        nationalite: 'Camerounaise',
        origine: 'IMPORT',
      },
    });
    ins[k] = (
      await db.inscription.create({
        data: { etudiantId: e.id, formationId: jeu.formationL1, anneeLibelle: jeu.libelle },
      })
    ).id;
    for (const m of [matiereId, autreMatiereId])
      await db.ligneProgramme.create({
        data: { inscriptionId: ins[k]!, matiereId: m, type: 'COURANTE', creeParId: ids.re! },
      });
  }
  // Préparation de test : session posée en ANONYMAT_LEVE avec ses copies notées (le circuit est testé ailleurs).
  sessionId = (
    await db.session.create({ data: { anneeId: jeu.anneeId, semestre: 1, type: 'NORMALE', etat: 'ANONYMAT_LEVE' } })
  ).id;
  await db.historiqueEtatSession.create({
    data: { sessionId, etatAvant: null, etat: 'ANONYMAT_LEVE', action: 'CREER', parId: ids.re! },
  });
  const epreuve = (code: string, id: string) =>
    db.epreuve.create({
      data: { sessionId, codeMatiere: code, matiereId: id, anonymatLeve: true, notesValidees: true },
    });
  epreuveId = (await epreuve('QM1', matiereId)).id;
  const autre = (await epreuve('QM2', autreMatiereId)).id;
  await copie(ins.A!, '0001', '8');
  await copie(ins.B!, '0002', '12');
  for (const [k, n] of [
    ['A', '0003'],
    ['B', '0004'],
  ] as const) {
    const x = await db.copie.create({
      data: { epreuveId: autre, inscriptionId: ins[k]!, numeroAnonymat: n, matriculeSaisi: k, creeParId: ids.ose! },
    });
    await db.noteExamen.create({
      data: { copieId: x.id, version: 1, presence: 'PRESENT', note: '11', auteurId: ids.ose! },
    });
  }
}, 180_000);
afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

describe('É-16 requêtes', () => {
  it('refusée tant que la session n’est pas publiée (409 ETAT_SESSION_INVALIDE)', async () => {
    await post(`/sessions/${sessionId}/calculer`, 're').expect(200);
    const r = await nouvelle().expect(409);
    expect(r.body.code).toBe('ETAT_SESSION_INVALIDE');
  });

  it('F-37 : la scolarité enregistre une requête sur une session publiée ; un autre profil reçoit 403', async () => {
    // Préparation de test : la session calculée est placée directement à l'état PUBLIEE, avec sa date de publication.
    await db.session.update({ where: { id: sessionId }, data: { etat: 'PUBLIEE', dateLimiteRequetes: null } });
    await db.historiqueEtatSession.create({
      data: { sessionId, etatAvant: 'CALCULEE', etat: 'PUBLIEE', action: 'PUBLIER', parId: ids.rf! },
    });
    await nouvelle('re').expect(403);
    await nouvelle('ose').expect(403);
    const r = await nouvelle().expect(201);
    expect(r.body).toMatchObject({ statut: 'RECUE', version: 1, correction: null });
    expect(r.body.numero).toMatch(/^REQ-\d{4}-\d{4}$/);
    // Date limite : publication + delaiRequetesJours (7) du jeu de règles.
    expect(new Date(r.body.dateLimite).getTime()).toBeGreaterThan(Date.now() + 6 * 86_400_000);
    const journal = await db.journalAudit.findFirst({ where: { objet: 'Requete', objetId: r.body.id } });
    expect(journal?.action).toBe('REQUETE_ENREGISTREE');
  });

  it('une seule requête ouverte par étudiant, session et matière : la seconde est refusée (409, référence) (6.42-a)', async () => {
    const ouverte = await db.requete.findFirstOrThrow({
      where: { sessionId, inscriptionId: ins.A!, matiereId, statut: 'RECUE' },
    });
    const avant = await db.requete.count({ where: { sessionId } });
    const r = await nouvelle().expect(409);
    expect(r.body).toMatchObject({ code: 'DOUBLON', champ: 'matiereId', params: { numero: ouverte.numero } });
    expect(r.body.message).toContain(ouverte.numero);
    expect(await db.requete.count({ where: { sessionId } })).toBe(avant);
    // Une autre matière du même étudiant reste possible.
    await post('/requetes', 'gs', { inscriptionId: ins.A, sessionId, matiereId: autreMatiereId, motif }).expect(201);
  });

  it('refusée après la date limite de la session (422, date dans le message)', async () => {
    await db.session.update({ where: { id: sessionId }, data: { dateLimiteRequetes: new Date('2020-01-02') } });
    const r = await nouvelle().expect(422);
    expect(r.body.params).toMatchObject({ date: '02/01/2020' });
    await db.session.update({ where: { id: sessionId }, data: { dateLimiteRequetes: null } });
  });

  it('F-39 : liste filtrable lue par GS, RE et RF ; 403 pour un autre profil', async () => {
    for (const compte of ['gs', 're', 'rf']) {
      const r = await get(`/requetes?sessionId=${sessionId}&statut=RECUE`, compte).expect(200);
      expect(r.body.length).toBeGreaterThan(0);
    }
    await get(`/requetes?sessionId=${sessionId}`, 'ose').expect(403);
  });

  it('F-38 : traitement motivé par le responsable des examens, version vérifiée, journal ; fondée sans note', async () => {
    // La requête ouverte de l'étudiant A sur la matière (enregistrée plus haut) : une seconde serait refusée.
    const { id } = await db.requete.findFirstOrThrow({
      where: { sessionId, inscriptionId: ins.A!, matiereId, statut: 'RECUE' },
    });
    await traiter(id, 'gs', { version: 1, decision: 'NON_FONDEE', motif }).expect(403);
    await traiter(id, 'rf', { version: 1, decision: 'NON_FONDEE', motif }).expect(403);
    await traiter(id, 're', { version: 1, decision: 'FONDEE' }).expect(400);
    await traiter(id, 're', { version: 9, decision: 'FONDEE', motif }).expect(409);
    const executions = await db.executionCalcul.count({ where: { sessionId } });
    const r = await traiter(id, 're', { version: 1, decision: 'FONDEE', motif }).expect(200);
    expect(r.body).toMatchObject({ statut: 'FONDEE', version: 2, nouvelleNote: null, correction: null });
    // Sans note proposée : ni nouvelle version de note ni recalcul.
    expect(await db.executionCalcul.count({ where: { sessionId } })).toBe(executions);
    const encore = await traiter(id, 're', { version: 2, decision: 'NON_FONDEE', motif }).expect(409);
    expect(encore.body.code).toBe('ETAT_INVALIDE');
    const journal = await db.journalAudit.findFirst({
      where: { objet: 'Requete', objetId: id, action: 'REQUETE_FONDEE' },
    });
    expect(journal).not.toBeNull();
    await get(`/requetes/${id}`, 'rf').expect(200);
  });

  it('RG-15 : fondée avec une note → nouvelle version (ancienne conservée), recalcul, documents à rééditer', async () => {
    const etablissementId = (await db.etablissement.findFirstOrThrow({ where: { enVigueur: true } })).id;
    const document = (parametres: object) =>
      db.documentEdite.create({
        data: { type: 'RESULTATS_MATIERE', parametres, definitif: false, etablissementId, editeParId: ids.re! },
      });
    const pv = await document({ session: sessionId, matiere: matiereId });
    await document({ session: sessionId, matiere: autreMatiereId }); // autre matière : non touchée
    const avant = await db.executionCalcul.findFirstOrThrow({ where: { sessionId }, orderBy: { numero: 'desc' } });
    const id = (await nouvelle().expect(201)).body.id;
    const r = await traiter(id, 're', {
      version: 1,
      decision: 'FONDEE',
      motif: 'Erreur de report de la note',
      nouvelleNote: '13,5',
    }).expect(200);
    expect(r.body).toMatchObject({ statut: 'FONDEE', nouvelleNote: '13.50' });
    // Nouvelle version de la note, motif « Requête REQ-… : … », l'ancienne conservée (invariant 1).
    const notes = await db.noteExamen.findMany({
      where: { copie: { epreuveId, inscriptionId: ins.A! } },
      orderBy: { version: 'asc' },
    });
    expect(notes.map((n) => [n.version, n.note?.toFixed(2)])).toEqual([
      [1, '8.00'],
      [2, '13.50'],
    ]);
    expect(notes[1]!.motif).toBe(`Requête ${r.body.numero} : Erreur de report de la note`);
    expect(notes[1]!.auteurId).toBe(ids.re);
    // Recalcul par le moteur : nouvelle exécution, la précédente conservée ; la session reste publiée.
    const apres = await db.executionCalcul.findFirstOrThrow({ where: { sessionId }, orderBy: { numero: 'desc' } });
    expect(apres.numero).toBe(avant.numero + 1);
    const resultat = (executionId: string) =>
      db.resultat.findFirstOrThrow({
        where: { executionId, inscriptionId: ins.A!, niveau: 'MATIERE', referenceId: matiereId },
      });
    expect((await resultat(avant.id)).noteExamen?.toFixed(2)).toBe('8.00');
    expect((await resultat(apres.id)).noteExamen?.toFixed(2)).toBe('13.50');
    expect((await session()).etat).toBe('PUBLIEE');
    // Vue : ancienne et nouvelle note, référence du recalcul, documents édités touchés par la correction.
    expect(r.body.correction).toEqual({
      ancienneNote: '8.00',
      ancienneAbsent: false,
      nouvelleNote: '13.50',
      versionNote: 2,
      calcul: apres.reference,
      documentsAReediter: [
        { id: pv.id, type: 'RESULTATS_MATIERE', reference: null, definitif: false, editeLe: pv.editeLe.toISOString() },
      ],
    });
    expect((await get(`/requetes/${id}`, 'gs').expect(200)).body.correction).toEqual(r.body.correction);
    // Journal dans la même transaction : décision, note corrigée, calcul.
    const actions = (await db.journalAudit.findMany({ where: { objetId: { in: [id, sessionId, notes[1]!.id] } } })).map(
      (j) => j.action,
    );
    expect(actions).toEqual(expect.arrayContaining(['REQUETE_FONDEE', 'NOTE_EXAMEN_CORRIGEE', 'CALCUL_EXECUTE']));
  });

  it('fondée avec une note : refusée sans copie de l’étudiant ou si la note ne change pas (422, rien n’est écrit)', async () => {
    const sansCopie = (await nouvelle('gs', jeu.e.E1.inscriptionId).expect(201)).body.id;
    const r1 = await traiter(sansCopie, 're', { version: 1, decision: 'FONDEE', motif, nouvelleNote: '12' });
    expect(r1.status).toBe(422);
    expect(r1.body.champ).toBe('nouvelleNote');
    const identique = (await nouvelle('gs', ins.B!).expect(201)).body.id;
    const executions = await db.executionCalcul.count({ where: { sessionId } });
    await traiter(identique, 're', { version: 1, decision: 'FONDEE', motif, nouvelleNote: '12' }).expect(422);
    expect(await db.executionCalcul.count({ where: { sessionId } })).toBe(executions);
    for (const id of [sansCopie, identique])
      expect(await db.requete.findUniqueOrThrow({ where: { id } })).toMatchObject({ statut: 'RECUE', version: 1 });
  });

  it('verrouillage : refusé tant qu’une requête reste à traiter, puis avant la date limite ; accepté ensuite', async () => {
    const enAttente = await db.requete.findMany({ where: { sessionId, statut: 'RECUE' } });
    expect(enAttente.length).toBeGreaterThan(0);
    const r1 = await post(`/sessions/${sessionId}/verrouiller`, 're', { motif: MOTIF_VERROU });
    expect(r1.status).toBe(422);
    expect(r1.body.params).toEqual({ n: enAttente.length });
    expect(r1.body.message).toContain(String(enAttente.length));
    for (const q of enAttente)
      await traiter(q.id, 're', { version: q.version, decision: 'NON_FONDEE', motif }).expect(200);
    // Date limite calculée (publication + 7 jours), puis fixée sur la session : non passée → refus avec la date.
    const r2 = await post(`/sessions/${sessionId}/verrouiller`, 're', { motif: MOTIF_VERROU });
    expect(r2.status).toBe(422);
    await db.session.update({ where: { id: sessionId }, data: { dateLimiteRequetes: new Date('2099-03-01') } });
    const r3 = await post(`/sessions/${sessionId}/verrouiller`, 're', { motif: MOTIF_VERROU });
    expect(r3.status).toBe(422);
    expect(r3.body.params).toEqual({ date: '01/03/2099' });
    expect((await session()).etat).toBe('PUBLIEE');
    await db.session.update({ where: { id: sessionId }, data: { dateLimiteRequetes: new Date('2020-01-02') } });
    const r4 = await post(`/sessions/${sessionId}/verrouiller`, 're', { motif: MOTIF_VERROU }).expect(200);
    expect(r4.body.etat).toBe('VERROUILLEE');
  });

  it('session verrouillée : le traitement est refusé (409 ETAT_SESSION_INVALIDE), aucune note n’est écrite', async () => {
    const q = await db.requete.create({
      data: { inscriptionId: ins.B!, sessionId, matiereId, motif, recueParId: ids.gs! },
    });
    const r = await traiter(q.id, 're', { version: 1, decision: 'FONDEE', motif, nouvelleNote: '15' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('ETAT_SESSION_INVALIDE');
    expect(await db.noteExamen.count({ where: { copie: { epreuveId, inscriptionId: ins.B! } } })).toBe(1);
  });
});
