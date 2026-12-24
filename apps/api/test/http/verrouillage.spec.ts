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
  for (const [nom, profils] of Object.entries({ re: ['RE'], rf: ['RF'], ose: ['OSE'] })) {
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
    await post(`/sessions/${sessionId}/rouvrir`, 'rf', { motif: MOTIF }).expect(403);
    const sansMotif = await post(`/sessions/${sessionId}/verrouiller`, 're', {});
    expect(sansMotif.status).toBe(400);
    expect(await acquis()).toEqual([]);
  });

  it('hors état : la réouverture d’une session publiée est refusée (409 ETAT_SESSION_INVALIDE)', async () => {
    const r = await post(`/sessions/${sessionId}/rouvrir`, 're', { motif: MOTIF });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('ETAT_SESSION_INVALIDE');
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
    const r = await post(`/sessions/${sessionId}/rouvrir`, 're', { motif: MOTIF_R }).expect(200);
    expect(r.body.etat).toBe('DELIBEREE');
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
  });
});
