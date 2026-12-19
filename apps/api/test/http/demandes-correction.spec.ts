// Demandes de correction (RG-57, É-30 ; décision du chef de produit du 18/12/2026) : dépôt, application, refus,
// annulation, visibilité, état de la session, quatre yeux et anonymat (invariant 3, RG-39).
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
  ose: ['OSE'],
  osn: ['OSN'],
  re: ['RE'],
  re2: ['RE'],
  re3: ['RE'], // n'a jamais vu la correspondance : traite la demande de note avant la levée
  gs: ['GS'],
  rf: ['RF'],
};
const motif = 'Erreur de report constatée sur la feuille';

let sessionId = '';
let epreuve = '';

const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);
const put = (chemin: string, compte: string, corps: object) =>
  http().put(api(chemin)).set('Cookie', c[compte]!).send(corps);

const copie = (numero: string) =>
  db.copie.findFirstOrThrow({ where: { epreuveId: epreuve, numeroAnonymat: numero, annulee: false } });

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  let auteur = '';
  for (const [nom, profils] of Object.entries(COMPTES)) {
    const id = await preparerCompte(db, `dc.${nom}`, { profils });
    auteur ||= id;
    c[nom] = await connecter(app, `dc.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  await post('/programmes/generer', 'gs', { annee: jeu.anneeId }).expect(200);
  sessionId = (await post('/sessions', 're', { anneeId: jeu.anneeId, semestre: 1 }).expect(201)).body.id;
  const epreuves = await get(`/sessions/${sessionId}/epreuves`, 're').expect(200);
  epreuve = epreuves.body.find((e: { codeMatiere: string }) => e.codeMatiere === 'MA1').id;
  // L'opérateur des en-têtes saisit 0401 avec le matricule de E1 (au lieu de E7), puis 0402 (E2), et termine.
  await post(`/epreuves/${epreuve}/copies`, 'ose', { numeroAnonymat: '0401', matricule: jeu.e.E1.matricule }).expect(
    201,
  );
  await post(`/epreuves/${epreuve}/copies`, 'ose', { numeroAnonymat: '0402', matricule: jeu.e.E2.matricule }).expect(
    201,
  );
  // Écart présents / copies bloquant (RG-56) : deux présents pour deux copies.
  await put(`/epreuves/${epreuve}/presents`, 'ose', { nombre: 2 }).expect(200);
  await post(`/epreuves/${epreuve}/terminer-en-tetes`, 'ose').expect(200);
}, 120_000);
afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

describe('RG-57 demandes de correction des en-têtes', () => {
  let demande = '';

  it('après « Terminer », l’opérateur des en-têtes dépose une demande de matricule (épreuve et numéro)', async () => {
    const r = await post('/demandes-correction', 'ose', {
      objet: 'EN_TETE',
      epreuveId: epreuve,
      numeroAnonymat: '0401',
      matricule: jeu.e.E7.matricule,
      motif,
    }).expect(201);
    demande = r.body.id;
    expect(r.body).toMatchObject({
      objet: 'EN_TETE',
      statut: 'EN_ATTENTE',
      numeroAnonymat: '0401',
      valeurActuelle: { numeroAnonymat: '0401', matricule: jeu.e.E1.matricule }, // auteur de l'en-tête
      valeurProposee: { numeroAnonymat: '0401', matricule: jeu.e.E7.matricule },
      actions: { annuler: true, appliquer: false, refuser: false },
      version: 1,
    });
    expect(r.body.numero).toMatch(/^DC-\d{4}-\d{4}$/);
    // Rien à corriger, matricule inconnu, copie non désignée.
    const meme = { objet: 'EN_TETE', epreuveId: epreuve, numeroAnonymat: '0402', matricule: jeu.e.E2.matricule, motif };
    expect((await post('/demandes-correction', 'ose', meme).expect(422)).body.code).toBe('REGLE_METIER');
    await post('/demandes-correction', 'ose', { ...meme, matricule: jeu.inconnu }).expect(422);
    await post('/demandes-correction', 'ose', { objet: 'EN_TETE', matricule: 'X', motif }).expect(400);
    await post('/demandes-correction', 'ose', { ...meme, numeroAnonymat: '0999' }).expect(404);
  });

  it('le responsable des examens l’applique : copie rattachée à E7, saisie rouverte, journal', async () => {
    // L'opérateur n'a pas le droit de traitement (F-25 V).
    const refus = await post(`/demandes-correction/${demande}/appliquer`, 'ose', { version: 1 }).expect(403);
    expect(refus.body).toMatchObject({ code: 'DROIT_INSUFFISANT', params: { fonction: 'F-25', niveau: 'V' } });
    await post(`/demandes-correction/${demande}/appliquer`, 're', { version: 9 }).expect(409);
    const r = await post(`/demandes-correction/${demande}/appliquer`, 're', { version: 1 }).expect(200);
    expect(r.body).toMatchObject({ statut: 'APPLIQUEE', recalculRequis: false, version: 2 });
    expect(r.body.traitePar).toBeTruthy();
    const c0401 = await copie('0401');
    expect(c0401).toMatchObject({ inscriptionId: jeu.e.E7.inscriptionId, matriculeSaisi: jeu.e.E7.matricule });
    expect((await db.epreuve.findUniqueOrThrow({ where: { id: epreuve } })).enTetesTerminesLe).toBeNull();
    const journal = await db.journalAudit.findMany({ where: { objetId: demande }, orderBy: { id: 'asc' } });
    expect(journal.map((j) => j.action)).toEqual(['DEMANDE_CORRECTION_DEPOSEE', 'DEMANDE_CORRECTION_APPLIQUEE']);
    expect(await db.journalAudit.count({ where: { action: 'COPIE_CORRIGEE_SUR_DEMANDE', objetId: c0401.id } })).toBe(1);
    // Déjà appliquée.
    await post(`/demandes-correction/${demande}/appliquer`, 're2', { version: 2 }).expect(409);
  });

  it('quatre yeux : le demandeur ne traite pas sa propre demande (422) ; un autre responsable l’applique', async () => {
    const r = await post('/demandes-correction', 're', {
      objet: 'EN_TETE',
      epreuveId: epreuve,
      numeroAnonymat: '0402',
      nouveauNumeroAnonymat: '0403',
      motif,
    }).expect(201);
    const refus = await post(`/demandes-correction/${r.body.id}/appliquer`, 're', { version: 1 }).expect(422);
    expect(refus.body).toMatchObject({ code: 'REGLE_METIER' });
    expect(refus.body.message).toContain('quatre yeux');
    await post(`/demandes-correction/${r.body.id}/appliquer`, 're2', { version: 1 }).expect(200);
    expect((await copie('0403')).inscriptionId).toBe(jeu.e.E2.inscriptionId);
  });
});

describe('RG-57 demandes de correction des notes d’examen (anonymat)', () => {
  let demande = '';
  const identites = () => Object.values(jeu.e).flatMap((e) => [e.matricule, e.noms, e.inscriptionId, e.etudiantId]);

  it('l’opérateur des notes dépose une demande par numéro d’anonymat : aucune identité dans la réponse', async () => {
    await put(`/copies/${(await copie('0401')).id}/note`, 'osn', { note: '10', version: 0 }).expect(200);
    await put(`/copies/${(await copie('0403')).id}/note`, 'osn', { note: '12', version: 0 }).expect(200);
    const r = await post('/demandes-correction', 'osn', {
      objet: 'NOTE_EXAMEN',
      epreuveId: epreuve,
      numeroAnonymat: '0401',
      note: '14',
      motif,
    }).expect(201);
    demande = r.body.id;
    expect(r.body).toMatchObject({
      numeroAnonymat: '0401',
      inscriptionId: null,
      valeurActuelle: { note: '10.00', presence: 'PRESENT' },
      valeurProposee: { note: '14.00', presence: 'PRESENT' },
    });
    const brut = JSON.stringify([r.body, (await get('/demandes-correction', 'osn').expect(200)).body]);
    for (const x of identites()) expect(brut).not.toContain(x);
    expect(brut).not.toMatch(/matricule|noms|prenoms/i);
  });

  it('l’opérateur des en-têtes ne dépose pas de demande de note (403)', async () => {
    const r = await post('/demandes-correction', 'ose', {
      objet: 'NOTE_EXAMEN',
      epreuveId: epreuve,
      numeroAnonymat: '0401',
      note: '14',
      motif,
    }).expect(403);
    expect(r.body).toMatchObject({ code: 'DROIT_INSUFFISANT', params: { fonction: 'F-23', niveau: 'E' } });
  });

  it('séparation (RG-39) : qui a vu la correspondance ne lit ni ne traite la demande ; refus motivé par un autre', async () => {
    expect((await get(`/demandes-correction/${demande}`, 're').expect(403)).body.code).toBe('SEPARATION_ANONYMAT');
    const liste = (await get('/demandes-correction?objet=NOTE_EXAMEN', 're').expect(200)).body as { id: string }[];
    expect(liste.map((d) => d.id)).not.toContain(demande);
    await post(`/demandes-correction/${demande}/refuser`, 're3', { version: 1 }).expect(400);
    const r = await post(`/demandes-correction/${demande}/refuser`, 're3', {
      version: 1,
      motif: 'La fiche de report porte bien 10',
    }).expect(200);
    expect(r.body).toMatchObject({ statut: 'REFUSEE', motifDecision: 'La fiche de report porte bien 10' });
    // La note n'a pas changé.
    expect(await db.noteExamen.count({ where: { copieId: (await copie('0401')).id } })).toBe(1);
  });
});

describe('RG-57 maquette et établissement (F-77)', () => {
  it('le responsable de la faculté dépose une demande de maquette ; la scolarité la marque traitée', async () => {
    const r = await post('/demandes-correction', 'rf', {
      objet: 'MAQUETTE',
      cible: 'UE UE1A – intitulé',
      valeurProposee: 'Fondamentaux de l’économie',
      motif,
      pieceReference: 'Arrêté 2026/014',
    }).expect(201);
    expect(r.body).toMatchObject({ objet: 'MAQUETTE', cible: 'UE UE1A – intitulé', sessionId: null });
    const id = r.body.id as string;
    await post(`/demandes-correction/${id}/traiter`, 'rf', { version: 1 }).expect(403);
    expect((await post(`/demandes-correction/${id}/appliquer`, 'gs', { version: 1 }).expect(409)).body.code).toBe(
      'ETAT_INVALIDE',
    );
    const t = await post(`/demandes-correction/${id}/traiter`, 'gs', { version: 1 }).expect(200);
    expect(t.body).toMatchObject({ statut: 'TRAITEE', version: 2 });
  });

  it('l’opérateur des en-têtes ne dépose pas de demande de maquette (403, F-77 E)', async () => {
    const r = await post('/demandes-correction', 'ose', {
      objet: 'MAQUETTE',
      cible: 'Matière MA1',
      valeurProposee: 'Coefficient 3',
      motif,
    }).expect(403);
    expect(r.body).toMatchObject({ code: 'DROIT_INSUFFISANT', params: { fonction: 'F-77', niveau: 'E' } });
  });

  it('annulation par le demandeur seul, une fois', async () => {
    const r = await post('/demandes-correction', 'rf', {
      objet: 'ETABLISSEMENT',
      cible: 'Sigle de la faculté',
      valeurProposee: 'FSEG-UEb',
      motif,
    }).expect(201);
    await post(`/demandes-correction/${r.body.id}/annuler`, 'gs', { version: 1 }).expect(403);
    expect(
      (await post(`/demandes-correction/${r.body.id}/annuler`, 'rf', { version: 1 }).expect(200)).body.statut,
    ).toBe('ANNULEE');
    await post(`/demandes-correction/${r.body.id}/annuler`, 'rf', { version: 2 }).expect(409);
  });
});

describe('RG-57 visibilité, état de la session, tableau de bord', () => {
  it('chacun voit ses demandes et celles dont il traite l’objet', async () => {
    const objets = async (compte: string, filtre = '') =>
      new Set(
        ((await get(`/demandes-correction${filtre}`, compte).expect(200)).body as { objet: string }[]).map(
          (d) => d.objet,
        ),
      );
    expect([...(await objets('osn'))]).toEqual(['NOTE_EXAMEN']);
    const gs = await objets('gs');
    expect(gs.has('MAQUETTE')).toBe(true);
    expect(gs.has('EN_TETE') || gs.has('NOTE_EXAMEN')).toBe(false);
    expect([...(await objets('ose', '?mien=true'))]).toEqual(['EN_TETE']);
    const enTete = (await get('/demandes-correction?objet=EN_TETE', 'ose').expect(200)).body[0];
    await get(`/demandes-correction/${enTete.id}`, 'gs').expect(403);
    await get('/demandes-correction/00000000-0000-4000-8000-000000000000', 'gs').expect(404);
  });

  it('session publiée ou verrouillée : dépôt refusé (409 ETAT_SESSION_INVALIDE)', async () => {
    const corps = {
      objet: 'EN_TETE',
      epreuveId: epreuve,
      numeroAnonymat: '0403',
      nouveauNumeroAnonymat: '0404',
      motif,
    };
    for (const etat of ['PUBLIEE', 'VERROUILLEE'] as const) {
      await db.session.update({ where: { id: sessionId }, data: { etat } });
      const r = await post('/demandes-correction', 'ose', corps).expect(409);
      expect(r.body).toMatchObject({ code: 'ETAT_SESSION_INVALIDE', params: { etat } });
    }
    await db.session.update({ where: { id: sessionId }, data: { etat: 'SAISIE' } });
    await post('/demandes-correction', 'ose', corps).expect(201);
  });

  it('tableau de bord : demandes en attente pour qui peut les traiter, pas pour le demandeur', async () => {
    const carte = async (compte: string) =>
      ((await get('/tableau-de-bord', compte).expect(200)).body.cartes as { code: string; compteur: number }[]).find(
        (x) => x.code === 'DEMANDES_CORRECTION',
      );
    expect((await carte('re3'))?.compteur).toBeGreaterThanOrEqual(1);
    expect(await carte('ose')).toBeUndefined();
  });
});
