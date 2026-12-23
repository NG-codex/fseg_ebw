// Jury de synthèse et listes signées (RG-44, W-09, DA-75) ; éléments de délibération signés (W-07 étape 4) :
// habilitations, liste initiale tirée des exécutions du moteur, résultats retenus écartés, liste figée après le dépôt
// du PDF signé, liste additive sans doublon, liste rectificative motivée et validée (quatre yeux), journal.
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
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;
const COMPTES: Record<string, string[]> = {
  gs: ['GS'],
  re: ['RE'],
  rf: ['RF'],
  sj: ['SJ'],
  ose: ['OSE'],
  osn: ['OSN'],
};
const PDF = Buffer.from('%PDF-1.4\n% liste signée de test\n%%EOF\n');
const motif = 'Requêtes fondées de la session de juillet';

const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);
const deposer = (chemin: string, compte: string, contenu: Buffer = PDF, champs: Record<string, string> = {}) => {
  let r = http().post(api(chemin)).set('Cookie', c[compte]!);
  for (const [k, v] of Object.entries(champs)) r = r.field(k, v);
  return r.attach('fichier', contenu, { filename: 'signe.pdf', contentType: 'application/pdf' });
};

let sessions: { s1: string; s2: string; executions: Record<string, string> };
let juryId = '';

// Résultat de semestre d'une inscription dans une exécution (données de test : le moteur est testé ailleurs).
async function semestre(
  executionId: string,
  sessionId: string,
  inscriptionId: string,
  n: 1 | 2,
  acquis: string,
  moyenne: string,
) {
  await db.resultat.create({
    data: {
      executionId,
      sessionId,
      inscriptionId,
      niveau: 'SEMESTRE',
      referenceId: `S${n}`,
      credits: '30',
      creditsAcquis: acquis,
      noteCalculee: moyenne,
      statut: acquis === '30' ? 'VALIDE' : 'NON_VALIDE',
    },
  });
}

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  let auteur = '';
  for (const [nom, profils] of Object.entries(COMPTES)) {
    const id = await preparerCompte(db, `jy.${nom}`, { profils });
    auteur ||= id;
    c[nom] = await connecter(app, `jy.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  const regles = await db.jeuRegles.findFirstOrThrow({ where: { anneeId: jeu.anneeId } });
  const executions: Record<string, string> = {};
  const ids: string[] = [];
  for (const n of [1, 2] as const) {
    const s = await db.session.create({
      data: { anneeId: jeu.anneeId, semestre: n, type: 'NORMALE', etat: 'PUBLIEE' },
    });
    const e = await db.executionCalcul.create({
      data: {
        sessionId: s.id,
        numero: 1,
        reference: `CALC-JY-${s.id.slice(0, 8)}`,
        jeuReglesId: regles.id,
        empreinteEntrees: 'test',
        empreinteSorties: 'test',
        anomalies: [],
        statistiques: [],
        classement: [],
        admisRattrapage: [],
        acquisACreer: [],
        lanceParId: auteur,
      },
    });
    executions[n] = e.id;
    ids.push(s.id);
    // E1 et E5 capitalisent tout (moyennes 12,50 / 11,25 et 14 / 14) ; E2 non (24 crédits au S2) ; E7 admis mais
    // résultats retenus au S1.
    await semestre(e.id, s.id, jeu.e.E1.inscriptionId, n, '30', n === 1 ? '12.5' : '11.25');
    await semestre(e.id, s.id, jeu.e.E5.inscriptionId, n, '30', '14');
    await semestre(e.id, s.id, jeu.e.E2.inscriptionId, n, n === 1 ? '30' : '24', '9.5');
    await semestre(e.id, s.id, jeu.e.E7.inscriptionId, n, '30', '15');
  }
  sessions = { s1: ids[0]!, s2: ids[1]!, executions };
  await db.retenueResultats.create({
    data: { inscriptionId: jeu.e.E7.inscriptionId, sessionId: sessions.s1, motif: 'NON_PAYE' },
  });
}, 180_000);
afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

describe('RG-44 jury de synthèse', () => {
  const creation = () => ({
    portee: 'NIVEAU',
    formationIds: [jeu.formationL1],
    sessionId: sessions.s2,
    dateJury: '2026-09-17',
    dateSessionExamen: '2026-07-31',
    intitule: 'Licence académique L1',
    presidentNom: 'Pr NOM Prénom',
  });

  it('F-41 E : RE crée le jury (journal) ; OSE et OSN reçoivent 403 ; diplomation refusée hors dernier niveau', async () => {
    await post('/jurys', 'ose', creation()).expect(403);
    await post('/jurys', 'osn', creation()).expect(403);
    const cycle = await post('/jurys', 're', { ...creation(), portee: 'CYCLE' }).expect(422);
    expect(cycle.body.params).toMatchObject({ niveau: 'L1' });
    const r = await post('/jurys', 're', creation()).expect(201);
    juryId = r.body.id;
    expect(r.body).toMatchObject({ portee: 'NIVEAU', sessionId: sessions.s2, listes: [] });
    expect(await db.journalAudit.findFirst({ where: { objet: 'Jury', objetId: juryId } })).toMatchObject({
      action: 'JURY_CREE',
    });
  });

  it('F-43 L : GS, RE, RF lisent les jurys ; OSN reçoit 403', async () => {
    for (const compte of ['gs', 're', 'rf']) await get(`/jurys?annee=${jeu.anneeId}`, compte).expect(200);
    await get(`/jurys?annee=${jeu.anneeId}`, 'osn').expect(403);
  });

  it('liste initiale : admis par ordre de mérite depuis les exécutions du moteur, résultats retenus écartés', async () => {
    await post(`/jurys/${juryId}/listes`, 'rf', { nature: 'INITIALE' }).expect(403);
    const additive = await post(`/jurys/${juryId}/listes`, 're', { nature: 'ADDITIVE_APRES_REQUETES' }).expect(400);
    expect(additive.body.champ).toBe('motif');
    const r = await post(`/jurys/${juryId}/listes`, 're', { nature: 'INITIALE' }).expect(201);
    expect(r.body).toMatchObject({ numero: 1, nature: 'INITIALE', statut: 'BROUILLON', resultatsRetenus: 1 });
    expect(
      r.body.lignes.map((l: { matricule: string; rang: number; moyenne: string; pourcentage: string }) => [
        l.rang,
        l.matricule,
        l.pourcentage,
        l.moyenne,
      ]),
    ).toEqual([
      [1, jeu.e.E5.matricule, '100.00', '14.00'],
      [2, jeu.e.E1.matricule, '100.00', '11.88'],
    ]);
    expect(r.body.lignes[0]).not.toHaveProperty('cote');
    // Une seule liste en brouillon : la suivante attend le dépôt du signé.
    const second = await post(`/jurys/${juryId}/listes`, 're', { nature: 'ADDITIVE_APRES_REQUETES', motif }).expect(
      409,
    );
    expect(second.body.code).toBe('ETAT_INVALIDE');
  });

  it('document du jury : POST /editions LISTE_JURY accepté (202) au droit F-43 E, refusé à RF (403)', async () => {
    const liste = (await get(`/jurys/${juryId}`, 're').expect(200)).body.listes[0];
    await post('/editions', 'rf', { type: 'LISTE_JURY', parametres: { liste: liste.id } }).expect(403);
    const r = await post('/editions', 're', { type: 'LISTE_JURY', parametres: { liste: liste.id }, format: 'xlsx' });
    expect(r.status).toBe(202);
  });

  it('dépôt du PDF signé : refusé sans PDF (422), puis liste SIGNEE et figée (409, déclencheur en base)', async () => {
    const liste = (await get(`/jurys/${juryId}`, 're').expect(200)).body.listes[0];
    await deposer(`/jurys/listes/${liste.id}/signee`, 'ose').expect(403);
    await deposer(`/jurys/listes/${liste.id}/signee`, 'gs', Buffer.from('pas un pdf')).expect(422);
    const r = await deposer(`/jurys/listes/${liste.id}/signee`, 'gs').expect(200);
    expect(r.body.statut).toBe('SIGNEE');
    const lu = (await get(`/jurys/${juryId}`, 'rf').expect(200)).body.listes[0];
    expect(lu.signee.empreinte).toMatch(/^[0-9a-f]{64}$/);
    await deposer(`/jurys/listes/${liste.id}/signee`, 'gs').expect(409);
    await post(`/jurys/listes/${liste.id}/actualiser`, 're').expect(409);
    const fichier = await get(`/jurys/listes/${liste.id}/signee`, 'rf').expect(200);
    expect(fichier.headers['content-type']).toContain('application/pdf');
    await expect(
      db.listeJury.update({ where: { id: liste.id }, data: { motif: 'modification interdite' } }),
    ).rejects.toThrow();
    expect(
      await db.journalAudit.findFirst({
        where: { objet: 'ListeJury', objetId: liste.id, action: 'LISTE_JURY_SIGNEE' },
      }),
    ).not.toBeNull();
  });

  it('liste additive : aucun nouvel admis (422), puis seulement l’étudiant devenu admis, numéro 2, motif exigé', async () => {
    await post(`/jurys/${juryId}/listes`, 're', { nature: 'ADDITIVE_APRES_REQUETES', motif }).expect(422);
    // Requête fondée : E2 capitalise désormais ses 30 crédits du semestre 2 (nouvelle exécution du moteur simulée).
    await db.resultat.updateMany({
      where: { executionId: sessions.executions[2], inscriptionId: jeu.e.E2.inscriptionId },
      data: { creditsAcquis: '30', noteCalculee: '10.5' },
    });
    const r = await post(`/jurys/${juryId}/listes`, 're', { nature: 'ADDITIVE_APRES_REQUETES', motif }).expect(201);
    expect(r.body).toMatchObject({ numero: 2, nature: 'ADDITIVE_APRES_REQUETES', motif });
    expect(r.body.lignes.map((l: { matricule: string }) => l.matricule)).toEqual([jeu.e.E2.matricule]);
    await deposer(`/jurys/listes/${r.body.id}/signee`, 're').expect(200);
  });

  it('liste rectificative : motivée, validée par RF (F-43 V, pas RE), signée ensuite ; la liste d’origine reste', async () => {
    const jury = (await get(`/jurys/${juryId}`, 're').expect(200)).body;
    const initiale = jury.listes[0];
    const sansMotif = await post(`/jurys/${juryId}/listes`, 're', {
      nature: 'RECTIFICATIVE',
      listeRectifieeId: initiale.id,
    }).expect(400);
    expect(sansMotif.body.champ).toBe('motif');
    // E1 ne remplit plus les conditions (correction d'une note du semestre 1).
    await db.resultat.updateMany({
      where: { executionId: sessions.executions[1], inscriptionId: jeu.e.E1.inscriptionId },
      data: { creditsAcquis: '24' },
    });
    const r = await post(`/jurys/${juryId}/listes`, 're', {
      nature: 'RECTIFICATIVE',
      listeRectifieeId: initiale.id,
      motif: 'Erreur de report d’une note du semestre 1',
    }).expect(201);
    expect(r.body).toMatchObject({ numero: 3, aValider: true, listePrecedenteId: initiale.id });
    expect(r.body.retraits.map((l: { matricule: string }) => l.matricule)).toEqual([jeu.e.E1.matricule]);
    await deposer(`/jurys/listes/${r.body.id}/signee`, 're').expect(409);
    await post(`/jurys/listes/${r.body.id}/valider`, 're', { motif: 'Validation de la rectification' }).expect(403);
    const v = await post(`/jurys/listes/${r.body.id}/valider`, 'rf', {
      motif: 'Validation de la rectification',
    }).expect(200);
    expect(v.body.validee).toMatchObject({ motif: 'Validation de la rectification' });
    await deposer(`/jurys/listes/${r.body.id}/signee`, 're').expect(200);
    const relue = (await get(`/jurys/${juryId}`, 're').expect(200)).body.listes[0];
    expect(relue.lignes.map((l: { matricule: string }) => l.matricule)).toEqual([
      jeu.e.E5.matricule,
      jeu.e.E1.matricule,
    ]);
  });
});

describe('W-07 étape 4 : éléments de délibération signés', () => {
  it('F-34 E (SJ) : refusé hors session délibérée (409), puis déposé une seule fois et lu (F-34 L)', async () => {
    const s = (
      await db.session.create({ data: { anneeId: jeu.anneeId, semestre: 1, type: 'RATTRAPAGE', etat: 'CALCULEE' } })
    ).id;
    const chemin = `/sessions/${s}/elements-deliberation`;
    const etat = await deposer(chemin, 'sj', PDF, { reference: 'DELIB-2026-S1R' }).expect(409);
    expect(etat.body.code).toBe('ETAT_SESSION_INVALIDE');
    await db.session.update({ where: { id: s }, data: { etat: 'DELIBEREE' } });
    await deposer(chemin, 're', PDF, { reference: 'DELIB-2026-S1R' }).expect(403);
    expect((await get(chemin, 're').expect(200)).body?.reference).toBeUndefined();
    const r = await deposer(chemin, 'sj', PDF, { reference: 'DELIB-2026-S1R' }).expect(201);
    expect(r.body).toMatchObject({ reference: 'DELIB-2026-S1R' });
    expect(r.body.empreinte).toMatch(/^[0-9a-f]{64}$/);
    await deposer(chemin, 'sj', PDF, { reference: 'DELIB-2026-S1R-BIS' }).expect(409);
    await get(`${chemin}/fichier`, 'rf').expect(200);
    await get(chemin, 'ose').expect(403);
    expect(
      await db.journalAudit.findFirst({
        where: { objet: 'Session', objetId: s, action: 'ELEMENTS_DELIBERATION_DEPOSES' },
      }),
    ).not.toBeNull();
  });
});
