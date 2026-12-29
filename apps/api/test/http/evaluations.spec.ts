// Circuit de l'examen de bout en bout (I1-12, I2-02, I2-04, I2-05, I2-06) : programme, session et épreuves,
// en-têtes de copies (É-10), notes par anonymat (É-11), contrôle et levée d'anonymat (É-12). Les tests d'anonymat
// inspectent le JSON brut de chaque route accessible à l'opérateur des notes et à l'opérateur des en-têtes.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import {
  ACTIONS_SESSION,
  type ActionSession,
  estPermise,
  etatsPermis,
  ORDRE_ETATS,
} from '../../src/sessions/sessions.etats.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const c: Record<string, string> = {}; // cookies par compte
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;

// Comptes : un profil chacun, plus un agent qui cumule les deux saisies (séparation épreuve par épreuve, RG-50)
// et un agent de la cellule informatique (toutes les actions, pour la table des états).
const COMPTES: Record<string, string[]> = {
  ose: ['OSE'],
  ose2: ['OSE'], // enregistre le pointage des associations saisies par « ose » (quatre yeux)
  osn: ['OSN'],
  osn2: ['OSN'],
  re: ['RE'],
  gs: ['GS'],
  agent: ['OSE', 'OSN'],
  cisi: ['GS', 'OSE', 'OSN', 'RE'],
  rf: ['RF'], // publication (F-40 V)
  sj: ['SJ'], // décisions du jury et clôture de la délibération (F-34 E)
};

let sessionId = '';
const ep: Record<string, string> = {}; // épreuves par code de matière

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  let auteur = '';
  for (const [nom, profils] of Object.entries(COMPTES)) {
    const id = await preparerCompte(db, `ex.${nom}`, { profils });
    auteur ||= id;
    c[nom] = await connecter(app, `ex.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
}, 120_000);
afterAll(async () => {
  // Une seule année ouverte à la fois (É-03) : les années d'essai sont closes pour ne pas gêner les autres suites.
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);
const put = (chemin: string, compte: string, corps: object) =>
  http().put(api(chemin)).set('Cookie', c[compte]!).send(corps);

// Toutes les chaînes d'identité du jeu d'essai : aucune ne doit apparaître dans une réponse anonyme.
function identites(): string[] {
  return Object.values(jeu.e).flatMap((e) => [e.matricule, e.noms, e.inscriptionId, e.etudiantId]);
}
// `champs` : refuse aussi tout champ d'identité (réponses de l'API) ; le journal, lui, peut porter le statut
// MATRICULE_INCONNU, mais jamais une valeur d'identité.
function sansIdentite(corps: unknown, champs = true): void {
  const brut = JSON.stringify(corps);
  for (const x of identites()) expect(brut).not.toContain(x);
  if (champs) expect(brut).not.toMatch(/matricule|noms|prenoms|inscription|etudiant/i);
}

async function copieDe(epreuve: string, numero: string): Promise<string> {
  const copie = await db.copie.findFirstOrThrow({
    where: { epreuveId: ep[epreuve]!, numeroAnonymat: numero, annulee: false },
  });
  return copie.id;
}

describe('I1-12 programme de l’inscription (RG-19)', () => {
  it('génération groupée par année : lignes COURANTE de chaque matière de la formation', async () => {
    await post('/programmes/generer', 'gs', {}).expect(400);
    await post('/programmes/generer', 'osn', { annee: jeu.anneeId }).expect(403);
    // Un niveau de l'année (É-22) : seules les inscriptions de ce niveau ; un niveau sans son année est refusé.
    const l3 = await db.formation.findUniqueOrThrow({ where: { id: jeu.formationL3 } });
    await post('/programmes/generer', 'gs', { niveau: l3.niveauId }).expect(400);
    const niveau = await post('/programmes/generer', 'gs', { annee: jeu.anneeId, niveau: l3.niveauId }).expect(200);
    expect(niveau.body).toEqual({ inscriptions: 2, lignesCreees: 2 * 2, programmesValidesIgnores: 0 });
    const r = await post('/programmes/generer', 'gs', { annee: jeu.anneeId }).expect(200);
    expect(r.body).toEqual({ inscriptions: 5, lignesCreees: 5 * 3, programmesValidesIgnores: 0 });
    // Idempotente : une seconde génération ne crée rien.
    expect(
      (await post('/programmes/generer', 'gs', { formation: jeu.formationL3 }).expect(200)).body.lignesCreees,
    ).toBe(0);
  });

  it('consultation : redoublant à valider (non utilisable), nouvel étudiant utilisable', async () => {
    const r = await get(`/inscriptions/${jeu.e.E3.inscriptionId}/programme`, 're').expect(200);
    expect(r.body).toMatchObject({ statutInscription: 'REDOUBLANT', validationRequise: true, utilisable: false });
    expect(r.body.lignes.map((l: { code: string }) => l.code).sort()).toEqual(['MA1', 'MCOM', 'MS2']);
    expect(r.body.lignes.every((l: { type: string }) => l.type === 'REPRISE')).toBe(true); // redoublant (RG-19)
    const e1 = await get(`/inscriptions/${jeu.e.E1.inscriptionId}/programme`, 'gs').expect(200);
    expect(e1.body).toMatchObject({ validationRequise: false, utilisable: true, validePar: null });
    await get(`/inscriptions/${jeu.e.E1.inscriptionId}/programme`, 'osn').expect(403);
    await get('/inscriptions/00000000-0000-4000-8000-000000000000/programme', 'gs').expect(404);
  });

  it('génération individuelle et validation : GS génère, RE valide ; un programme validé n’est plus régénéré', async () => {
    const id = jeu.e.E7.inscriptionId;
    expect((await post(`/inscriptions/${id}/programme/generer`, 'gs').expect(200)).body.lignes).toHaveLength(3);
    await post(`/inscriptions/${id}/programme/valider`, 'gs').expect(403);
    const v = await post(`/inscriptions/${id}/programme/valider`, 're').expect(200);
    expect(v.body.validePar).toBeTruthy();
    expect((await post(`/inscriptions/${id}/programme/valider`, 're').expect(409)).body.code).toBe('ETAT_INVALIDE');
    expect((await post(`/inscriptions/${id}/programme/generer`, 'gs').expect(409)).body.code).toBe('ETAT_INVALIDE');
    const g = await post('/programmes/generer', 'gs', { formation: jeu.formationL1 }).expect(200);
    expect(g.body.programmesValidesIgnores).toBe(1);
  });

  it('validation d’un programme vide refusée', async () => {
    const etudiant = await db.etudiant.create({
      data: {
        matricule: `${jeu.inconnu}V`,
        noms: 'VIDE',
        prenoms: 'Programme',
        dateNaissance: new Date('2004-01-01'),
        lieuNaissance: 'Ebolowa',
        sexe: 'M',
        nationalite: 'Camerounaise',
      },
    });
    const vide = await db.inscription.create({
      data: { etudiantId: etudiant.id, formationId: jeu.formationL1, anneeLibelle: jeu.libelle },
    });
    expect((await post(`/inscriptions/${vide.id}/programme/valider`, 're').expect(422)).body.code).toBe('REGLE_METIER');
  });
});

describe('I2-02 sessions et épreuves (É-13)', () => {
  it('création par le responsable des examens : état OUVERTE, frise, une épreuve par code de matière du semestre', async () => {
    await post('/sessions', 'ose', { anneeId: jeu.anneeId, semestre: 1 }).expect(403);
    const r = await post('/sessions', 're', { anneeId: jeu.anneeId, semestre: 1 }).expect(201);
    sessionId = r.body.id;
    expect(r.body).toMatchObject({ etat: 'OUVERTE', type: 'NORMALE', annee: jeu.libelle, version: 1 });
    expect(r.body.frise).toHaveLength(9);
    expect(r.body.frise[0].date).toBeTruthy();
    expect(r.body.frise[1].date).toBeNull();
    expect(r.body.actionsPermises).toContain('SAISIR_EN_TETE');
    expect(r.body.actionsPermises).not.toContain('SAISIR_NOTE');

    const epreuves = await get(`/sessions/${sessionId}/epreuves`, 'osn').expect(200);
    // MCOM est commune aux deux formations : une seule épreuve ; MS2 (semestre 2) n'en fait pas partie.
    expect(epreuves.body.map((e: { codeMatiere: string }) => e.codeMatiere)).toEqual(['MA1', 'MB3', 'MCOM']);
    for (const e of epreuves.body as { id: string; codeMatiere: string }[]) ep[e.codeMatiere] = e.id;
    const mcom = epreuves.body.find((e: { codeMatiere: string }) => e.codeMatiere === 'MCOM');
    expect(mcom.formations).toEqual(['L1 SEG', 'L3 CCA']);
    // Inscrits de MA1 : E1, E2, E5, E7 (E3 redoublant au programme non validé ; E4 et E6 en L3).
    expect(epreuves.body.find((e: { codeMatiere: string }) => e.codeMatiere === 'MA1').inscrits).toBe(4);
  });

  it('doublon, rattrapage, année inconnue, lectures et droits', async () => {
    expect((await post('/sessions', 're', { anneeId: jeu.anneeId, semestre: 1 }).expect(409)).body.code).toBe(
      'DOUBLON',
    );
    const ratt = await post('/sessions', 're', { anneeId: jeu.anneeId, semestre: 1, type: 'RATTRAPAGE' }).expect(422);
    expect(ratt.body.champ).toBe('type');
    await post('/sessions', 're', { anneeId: '00000000-0000-4000-8000-000000000000', semestre: 1 }).expect(404);
    const liste = await get(`/sessions?annee=${jeu.anneeId}`, 're').expect(200);
    expect(liste.body.map((s: { id: string }) => s.id)).toContain(sessionId);
    await get(`/sessions/${sessionId}`, 'osn').expect(200);
    await get(`/sessions/${sessionId}`, 'gs').expect(403);
    await get(`/epreuves/${ep.MA1}`, 'ose').expect(200);
    await get('/sessions/00000000-0000-4000-8000-000000000000/epreuves', 're').expect(404);
    await get('/epreuves/00000000-0000-4000-8000-000000000000', 're').expect(404);
  });

  it('année clôturée : création refusée', async () => {
    const close = await db.anneeAcademique.create({
      data: {
        libelle: `${jeu.libelle}-C`,
        dateDebut: new Date('2000-10-01'),
        dateFin: new Date('2001-09-30'),
        statut: 'CLOTUREE',
      },
    });
    expect((await post('/sessions', 're', { anneeId: close.id, semestre: 1 }).expect(422)).body.champ).toBe('anneeId');
  });

  it('régénération des épreuves après validation d’un programme (OUVERTE, SAISIE)', async () => {
    const r = await post(`/sessions/${sessionId}/epreuves/generer`, 're').expect(200);
    expect(r.body).toEqual({ epreuvesCreees: 0 });
    await post(`/sessions/${sessionId}/epreuves/generer`, 'ose').expect(403);
  });
});

describe('I2-04 en-têtes de copies (É-10, RG-39)', () => {
  // RG-59 : le nombre d'émargés de la feuille de présence est saisi avant tout en-tête.
  beforeAll(async () => {
    for (const code of ['MA1', 'MB3', 'MCOM'])
      await put(`/epreuves/${ep[code]}/presents`, 'ose', { nombre: 0 }).expect(200);
  });

  it('critère 5 : plage 0401–0542 → effectif 142 ; plage d’une formation étrangère refusée', async () => {
    await put(`/epreuves/${ep.MA1}/intervalle`, 'ose', { debut: '0542', fin: '0401' }).expect(400);
    const r = await put(`/epreuves/${ep.MA1}/intervalle`, 'ose', { debut: '0401', fin: '0542' }).expect(200);
    expect(r.body.intervalles).toEqual([{ debut: '0401', fin: '0542', formationId: null, effectif: 142 }]);
    const refus = await put(`/epreuves/${ep.MA1}/intervalle`, 'ose', {
      debut: '0001',
      fin: '0010',
      formationId: jeu.formationL3, // L3 ne compose pas MA1
    });
    expect(refus.status).toBe(422);
    // Plage par spécialité sur la matière commune (RG-31).
    const mcom = await put(`/epreuves/${ep.MCOM}/intervalle`, 'ose', {
      debut: '0800',
      fin: '0899',
      formationId: jeu.formationL3,
    }).expect(200);
    expect(mcom.body.intervalles[0]).toMatchObject({ formationId: jeu.formationL3, effectif: 100 });
    expect(
      (await put(`/epreuves/${ep.MA1}/intervalle`, 'ose', { debut: '0401', fin: '0542', version: 1 }).expect(409)).body
        .code,
    ).toBe('VERSION_PERIMEE');
  });

  it('critère 10 : l’opérateur des notes reçoit 403 sur la saisie des en-têtes', async () => {
    const r = await post(`/epreuves/${ep.MA1}/copies`, 'osn', {
      numeroAnonymat: '0401',
      matricule: jeu.e.E1.matricule,
    });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('DROIT_INSUFFISANT');
  });

  it('en-tête saisi : seul l’en-tête en cours revient, avec le nom ; la session passe en SAISIE', async () => {
    const r = await post(`/epreuves/${ep.MA1}/copies`, 'ose', {
      numeroAnonymat: '0401',
      matricule: jeu.e.E1.matricule.toLowerCase(),
    }).expect(201);
    expect(Object.keys(r.body).sort()).toEqual(
      [
        'composeSansAutorisation',
        'etudiant',
        'horsIntervalle',
        'id',
        'matriculeSaisi',
        'numeroAnonymat',
        'rattachement',
      ].sort(),
    );
    expect(r.body).toMatchObject({
      numeroAnonymat: '0401',
      matriculeSaisi: jeu.e.E1.matricule,
      rattachement: 'RATTACHEE',
      etudiant: { noms: jeu.e.E1.noms, prenoms: jeu.e.E1.prenoms, formation: 'L1 SEG' },
      composeSansAutorisation: false,
      horsIntervalle: false,
    });
    const s = await get(`/sessions/${sessionId}`, 're').expect(200);
    expect(s.body.etat).toBe('SAISIE');
    expect(s.body.frise[1].date).toBeTruthy();
    expect(s.body.historique.at(-1)).toMatchObject({ etatAvant: 'OUVERTE', etat: 'SAISIE', action: 'SAISIR_EN_TETE' });
  });

  it('critère 2 et RG-18 : numéro déjà attribué refusé ; étudiant déjà saisi refusé', async () => {
    const r = await post(`/epreuves/${ep.MA1}/copies`, 'ose', {
      numeroAnonymat: '0401',
      matricule: jeu.e.E2.matricule,
    });
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ code: 'DOUBLON', champ: 'numeroAnonymat' });
    expect(r.body.message).toBe('Le numéro 0401 est déjà attribué dans cette épreuve.');
    const d = await post(`/epreuves/${ep.MA1}/copies`, 'ose', {
      numeroAnonymat: '0402',
      matricule: jeu.e.E1.matricule,
    });
    expect(d.status).toBe(409);
    expect(d.body).toMatchObject({ code: 'DOUBLON', champ: 'matricule' });
    await post(`/epreuves/${ep.MA1}/copies`, 'ose', { numeroAnonymat: '12', matricule: jeu.e.E2.matricule }).expect(
      400,
    );
  });

  it('critère 3 : étudiant non autorisé à composer → en-tête accepté et signalé', async () => {
    const r = await post(`/epreuves/${ep.MA1}/copies`, 'ose', {
      numeroAnonymat: '0402',
      matricule: jeu.e.E2.matricule,
    });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ rattachement: 'RATTACHEE', composeSansAutorisation: true });
  });

  it('critère 7 : matricule inconnu → en-tête enregistré, non rattaché, sans identité', async () => {
    const r = await post(`/epreuves/${ep.MA1}/copies`, 'ose', { numeroAnonymat: '0403', matricule: jeu.inconnu });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ rattachement: 'MATRICULE_INCONNU', etudiant: null, matriculeSaisi: jeu.inconnu });
  });

  it('RG-20 : matière acquise → 422 MATIERE_ACQUISE ; matière hors programme → 422', async () => {
    const a = await post(`/epreuves/${ep.MA1}/copies`, 'ose', {
      numeroAnonymat: '0404',
      matricule: jeu.e.E5.matricule,
    });
    expect(a.status).toBe(422);
    expect(a.body.code).toBe('MATIERE_ACQUISE');
    const h = await post(`/epreuves/${ep.MA1}/copies`, 'ose', {
      numeroAnonymat: '0404',
      matricule: jeu.e.E6.matricule,
    });
    expect(h.status).toBe(422);
    expect(h.body).toMatchObject({ code: 'REGLE_METIER', champ: 'matricule' });
  });

  it('programme non validé (É-22) refusé, puis accepté après validation ; numéro hors plage signalé', async () => {
    const r = await post(`/epreuves/${ep.MA1}/copies`, 'ose', {
      numeroAnonymat: '0600',
      matricule: jeu.e.E3.matricule,
    });
    expect(r.status).toBe(422);
    expect(r.body.message).toContain('Programme non validé');
    await post(`/inscriptions/${jeu.e.E3.inscriptionId}/programme/valider`, 're').expect(200);
    const ok = await post(`/epreuves/${ep.MA1}/copies`, 'ose', {
      numeroAnonymat: '0600',
      matricule: jeu.e.E3.matricule,
    });
    expect(ok.status).toBe(201);
    expect(ok.body.horsIntervalle).toBe(true);
  });

  it('encart d’identification : inscrits à la matière, sans numéro d’anonymat', async () => {
    await get(`/epreuves/${ep.MA1}/inscrits?matricule=X`, 'ose').expect(400);
    const prefixe = jeu.e.E1.matricule.slice(0, -1);
    const r = await get(`/epreuves/${ep.MA1}/inscrits?matricule=${prefixe}`, 'ose').expect(200);
    const parMatricule = new Map(r.body.map((x: { matricule: string }) => [x.matricule, x]));
    expect(parMatricule.get(jeu.e.E1.matricule)).toMatchObject({ autorise: true, aDejaUneCopie: true });
    expect(parMatricule.get(jeu.e.E7.matricule)).toMatchObject({ autorise: true, aDejaUneCopie: false });
    expect(parMatricule.get(jeu.e.E2.matricule)).toMatchObject({ autorise: false });
    expect(parMatricule.has(jeu.e.E4.matricule)).toBe(false); // L3 : MA1 hors programme
    for (const x of r.body)
      expect(Object.keys(x).sort()).toEqual(
        ['aDejaUneCopie', 'autorise', 'formation', 'matricule', 'noms', 'prenoms'].sort(),
      );
    expect((await get(`/epreuves/${ep.MA1}/inscrits?matricule=ZZZZZ`, 'ose').expect(200)).body).toEqual([]);
    await get(`/epreuves/${ep.MA1}/inscrits?matricule=${prefixe}`, 'osn').expect(403);
  });

  it('critères 1 et 9 : l’opérateur des en-têtes ne voit que les numéros et « a une note »', async () => {
    const r = await get(`/epreuves/${ep.MA1}/copies`, 'ose').expect(200);
    expect(r.body.map((x: { numeroAnonymat: string }) => x.numeroAnonymat)).toEqual(['0401', '0402', '0403', '0600']);
    for (const x of r.body) expect(Object.keys(x).sort()).toEqual(['aNote', 'numeroAnonymat']);
    sansIdentite(r.body);
    const un = await get(`/epreuves/${ep.MA1}/copies?numero=0402`, 'ose').expect(200);
    expect(un.body).toEqual([{ numeroAnonymat: '0402', aNote: false }]);
    await get(`/epreuves/${ep.MA1}/copies`, 'osn').expect(403);
  });

  it('vue complète réservée au droit de contrôle (F-20 V), consultation journalisée', async () => {
    const r = await get(`/epreuves/${ep.MA1}/copies`, 're').expect(200);
    const e1 = r.body.find((x: { numeroAnonymat: string }) => x.numeroAnonymat === '0401');
    expect(e1).toMatchObject({
      matricule: jeu.e.E1.matricule,
      noms: jeu.e.E1.noms,
      formation: 'L1 SEG',
      annulee: false,
    });
    const journal = await db.journalAudit.count({
      where: { action: 'CORRESPONDANCE_CONSULTEE', objetId: ep.MA1 },
    });
    expect(journal).toBeGreaterThan(0);
    await get('/epreuves/00000000-0000-4000-8000-000000000000/copies', 're').expect(404);
  });

  it('critère 6 et règles : annulation motivée par RE (jamais de suppression), numéro libéré, rattachement motivé', async () => {
    const inconnue = await copieDe('MA1', '0403');
    await post(`/copies/${inconnue}/annuler`, 'ose', { motif: 'Association erronée constatée' }).expect(403);
    await post(`/copies/${inconnue}/annuler`, 're', { motif: 'court' }).expect(400);
    const a = await post(`/copies/${inconnue}/annuler`, 're', { motif: 'Association erronée constatée' }).expect(200);
    expect(a.body).toMatchObject({ annulee: true, motifAnnulation: 'Association erronée constatée', version: 2 });
    expect((await post(`/copies/${inconnue}/annuler`, 're', { motif: 'Association erronée constatée' })).status).toBe(
      409,
    );
    await http()
      .delete(api(`/copies/${inconnue}`))
      .set('Cookie', c.re!)
      .expect(404); // aucune route DELETE
    // Le numéro est libéré ; l'association annulée reste visible par RE avec son motif.
    await post(`/epreuves/${ep.MA1}/copies`, 'ose', { numeroAnonymat: '0403', matricule: jeu.inconnu }).expect(201);
    const vue = await get(`/epreuves/${ep.MA1}/copies?numero=0403`, 're').expect(200);
    expect(vue.body.map((x: { annulee: boolean }) => x.annulee)).toEqual([true, false]);

    const nouvelle = await copieDe('MA1', '0403');
    const corps = { inscriptionId: jeu.e.E5.inscriptionId, motif: 'Matricule mal écrit par l’étudiant' };
    expect((await post(`/copies/${nouvelle}/rattacher`, 're', corps).expect(422)).body.code).toBe('MATIERE_ACQUISE');
    const r = await post(`/copies/${nouvelle}/rattacher`, 're', { ...corps, inscriptionId: jeu.e.E7.inscriptionId });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      rattachement: 'RATTACHEE',
      matricule: jeu.e.E7.matricule,
      motifRattachement: corps.motif,
    });
    expect(
      (await post(`/copies/${nouvelle}/rattacher`, 're', { ...corps, inscriptionId: jeu.e.E7.inscriptionId })).status,
    ).toBe(409);
    await post('/copies/00000000-0000-4000-8000-000000000000/annuler', 're', { motif: corps.motif }).expect(404);
  });

  it('rattachement : déjà une copie pour l’étudiant, inscription d’une autre année, version périmée', async () => {
    await post(`/epreuves/${ep.MA1}/copies`, 'ose', { numeroAnonymat: '0405', matricule: jeu.inconnu }).expect(201);
    const copie = await copieDe('MA1', '0405');
    const motif = 'Matricule mal écrit par l’étudiant';
    const d = await post(`/copies/${copie}/rattacher`, 're', { inscriptionId: jeu.e.E1.inscriptionId, motif });
    expect(d.body).toMatchObject({ code: 'DOUBLON', champ: 'matricule' });
    const inconnue = '00000000-0000-4000-8000-000000000000';
    await post(`/copies/${copie}/rattacher`, 're', { inscriptionId: inconnue, motif }).expect(404);
    await post(`/copies/${copie}/rattacher`, 're', { inscriptionId: jeu.e.E1.inscriptionId, motif, version: 9 }).expect(
      409,
    );
    await post(`/copies/${copie}/annuler`, 're', { motif: 'Copie de test à retirer' }).expect(200);
  });

  it('journal : aucune ligne du circuit ne porte l’identité à côté d’une copie', async () => {
    const lignes = await db.journalAudit.findMany({
      where: {
        objet: 'Copie',
        objetId: { in: (await db.copie.findMany({ where: { epreuveId: ep.MA1 } })).map((x) => x.id) },
      },
    });
    expect(lignes.length).toBeGreaterThan(0);
    sansIdentite(
      lignes.map((l) => [l.ancienneValeur, l.nouvelleValeur]),
      false,
    );
  });
});

describe('I2-05 notes par anonymat (É-11) et séparation', () => {
  it('critère supplémentaire : l’opérateur des en-têtes reçoit 403 sur la saisie et la grille des notes', async () => {
    const copie = await copieDe('MA1', '0401');
    expect((await put(`/copies/${copie}/note`, 'ose', { note: '12', version: 0 })).status).toBe(403);
    await get(`/epreuves/${ep.MA1}/notes`, 'ose').expect(403);
  });

  it('critère 1 : la grille ne contient aucune identité (forme stricte, JSON brut inspecté)', async () => {
    const r = await get(`/epreuves/${ep.MA1}/notes`, 'osn').expect(200);
    expect(Object.keys(r.body).sort()).toEqual(['compteurs', 'contexte', 'copies']);
    for (const x of r.body.copies)
      expect(Object.keys(x).sort()).toEqual(['absent', 'id', 'note', 'numeroAnonymat', 'version']);
    // RG-59 : l'opérateur des notes voit le nombre d'émargés (un nombre, aucun nom).
    expect(r.body.compteurs).toEqual({ copies: 4, notees: 0, absentes: 0, sansNote: 4, emarges: 0 });
    sansIdentite(r.body);
    sansIdentite((await get(`/sessions/${sessionId}/epreuves`, 'osn').expect(200)).body);
    sansIdentite((await get(`/epreuves/${ep.MA1}`, 'osn').expect(200)).body);
    sansIdentite((await get(`/sessions/${sessionId}`, 'osn').expect(200)).body);
    await get('/epreuves/00000000-0000-4000-8000-000000000000/notes', 'osn').expect(404);
  });

  it('session OUVERTE ou SAISIE : la note se saisit en SAISIE ; critère 2 (21 refusé), virgule acceptée', async () => {
    const copie = await copieDe('MA1', '0401');
    const hors = await put(`/copies/${copie}/note`, 'osn', { note: '21', version: 0 }).expect(400);
    expect(hors.body.message).toBe('La note doit être comprise entre 0 et 20.');
    await put(`/copies/${copie}/note`, 'osn', { note: '12.555', version: 0 }).expect(400);
    const r = await put(`/copies/${copie}/note`, 'osn', { note: '12,5', version: 0 }).expect(200);
    expect(r.body).toEqual({ id: copie, numeroAnonymat: '0401', note: '12.50', absent: false, version: 1 });
    // Même valeur : rien d'écrit.
    expect(
      (await put(`/copies/${copie}/note`, 'osn', { note: '12.50', version: 1, motif: 'Ressaisie identique' })).body
        .version,
    ).toBe(1);
  });

  it('critère 3 et invariant 1 : ABSENT = note vide ; correction = nouvelle version motivée, jamais en place', async () => {
    const copie = await copieDe('MA1', '0401');
    await put(`/copies/${copie}/note`, 'osn', { note: '5', absent: true, version: 1 }).expect(400);
    const sansMotif = await put(`/copies/${copie}/note`, 'osn', { absent: true, version: 1 }).expect(400);
    expect(sansMotif.body.champ).toBe('motif');
    await put(`/copies/${copie}/note`, 'osn', { absent: true, version: 0, motif: 'Copie blanche constatée' }).expect(
      409,
    );
    const r = await put(`/copies/${copie}/note`, 'osn2', { absent: true, version: 1, motif: 'Absent selon la liste' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ note: null, absent: true, version: 2 });
    const versions = await db.noteExamen.findMany({ where: { copieId: copie }, orderBy: { version: 'asc' } });
    expect(versions.map((v) => [v.version, v.presence, v.note?.toFixed(2) ?? null])).toEqual([
      [1, 'PRESENT', '12.50'],
      [2, 'ABSENT', null],
    ]);
    const journal = await db.journalAudit.findFirstOrThrow({
      where: { action: 'NOTE_EXAMEN_CORRIGEE', objetId: versions[1]!.id },
    });
    expect(journal).toMatchObject({
      motif: 'Absent selon la liste',
      ancienneValeur: { note: '12.50', presence: 'PRESENT' },
    });
    await put('/copies/00000000-0000-4000-8000-000000000000/note', 'osn', { note: '10', version: 0 }).expect(404);
  });

  it('copie annulée : pas de note', async () => {
    const annulee = await db.copie.findFirstOrThrow({ where: { epreuveId: ep.MA1, annulee: true } });
    expect((await put(`/copies/${annulee.id}/note`, 'osn', { note: '10', version: 0 })).status).toBe(409);
  });

  it('RG-39 / RG-50 : l’auteur des en-têtes d’une épreuve n’en saisit ni n’en lit les notes, quel que soit le mode', async () => {
    await post(`/epreuves/${ep.MCOM}/copies`, 'agent', {
      numeroAnonymat: '0801',
      matricule: jeu.e.E1.matricule,
    }).expect(201);
    const copie = await copieDe('MCOM', '0801');
    const r = await put(`/copies/${copie}/note`, 'agent', { note: '14', version: 0 });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('SEPARATION_ANONYMAT');
    expect((await get(`/epreuves/${ep.MCOM}/notes`, 'agent')).body.code).toBe('SEPARATION_ANONYMAT');
    expect((await post(`/epreuves/${ep.MCOM}/terminer-notes`, 'agent')).body.code).toBe('SEPARATION_ANONYMAT');
    // Sur une autre épreuve, le même agent saisit des notes… puis ne peut plus en saisir les en-têtes.
    const autre = await copieDe('MA1', '0402');
    await put(`/copies/${autre}/note`, 'agent', { note: '9.75', version: 0 }).expect(200);
    const inverse = await post(`/epreuves/${ep.MA1}/copies`, 'agent', {
      numeroAnonymat: '0410',
      matricule: jeu.inconnu,
    });
    expect(inverse.body.code).toBe('SEPARATION_ANONYMAT');
  });

  it('séparation : qui a consulté la correspondance ne saisit pas les notes ; qui a saisi des notes ne la consulte pas', async () => {
    await get(`/epreuves/${ep.MB3}/copies`, 'cisi').expect(200); // vue complète consultée (journalisée)
    await post(`/epreuves/${ep.MB3}/copies`, 'ose', { numeroAnonymat: '0901', matricule: jeu.e.E4.matricule }).expect(
      201,
    );
    const copie = await copieDe('MB3', '0901');
    expect((await put(`/copies/${copie}/note`, 'cisi', { note: '11', version: 0 })).body.code).toBe(
      'SEPARATION_ANONYMAT',
    );
    await put(`/copies/${copie}/note`, 'osn', { note: '11', version: 0 }).expect(200);
    // Un agent qui a saisi des notes de MA1 (agent) n'a pas le droit F-20 V ; cisi saisit une note de MCOM puis
    // ne voit pas la correspondance de MCOM.
    await post(`/epreuves/${ep.MCOM}/copies`, 'ose', { numeroAnonymat: '0802', matricule: jeu.e.E4.matricule }).expect(
      201,
    );
    await put(`/copies/${await copieDe('MCOM', '0802')}/note`, 'cisi', { note: '8', version: 0 }).expect(200);
    expect((await get(`/epreuves/${ep.MCOM}/copies`, 'cisi')).body.code).toBe('SEPARATION_ANONYMAT');
    const annul = await post(`/copies/${await copieDe('MCOM', '0802')}/annuler`, 'cisi', {
      motif: 'Essai de séparation',
    });
    expect(annul.body.code).toBe('SEPARATION_ANONYMAT');
  });
});

describe('I2-06 contrôle, double pointage et levée d’anonymat (É-12, RG-31, RG-53)', () => {
  // RG-56 : nombre de présents égal au nombre de copies non annulées, saisi avant la fin de saisie des en-têtes.
  async function presentsEgaux(code: string): Promise<void> {
    const copies = (await get(`/epreuves/${ep[code]}`, 're').expect(200)).body.compteurs.copies as number;
    await put(`/epreuves/${ep[code]}/presents`, 'ose', { nombre: copies, reference: `EM-${code}` }).expect(200);
  }

  async function terminerTout(): Promise<void> {
    for (const code of ['MA1', 'MB3', 'MCOM']) {
      await presentsEgaux(code);
      await post(`/epreuves/${ep[code]}/terminer-en-tetes`, 'ose').expect(200);
      await post(`/epreuves/${ep[code]}/terminer-notes`, 'osn').expect(200);
    }
  }

  it('contrôle refusé tant que les saisies ne sont pas terminées et complètes', async () => {
    const r = await post(`/sessions/${sessionId}/controler`, 're').expect(409);
    expect(r.body.code).toBe('SAISIE_INCOMPLETE');
    expect(r.body.params.epreuves.length).toBe(3);
    await post(`/sessions/${sessionId}/controler`, 'osn').expect(403);
  });

  it('RG-56, RG-59, RG-60 : émargés avant les en-têtes, écart signalé sans bloquer, renvoi en saisie motivé', async () => {
    const chemin = `/epreuves/${ep.MB3}`;
    const copies = (await get(chemin, 're').expect(200)).body.compteurs.copies as number;
    // RG-59 : sans nombre d'émargés, aucun en-tête n'est accepté.
    await db.epreuve.update({ where: { id: ep.MB3 }, data: { nombrePresents: null } });
    const sansEmarges = await post(`${chemin}/copies`, 'ose', { numeroAnonymat: '0999', matricule: jeu.inconnu });
    expect(sansEmarges.body).toMatchObject({ code: 'REGLE_METIER', champ: 'nombrePresents' });
    const sans = await post(`${chemin}/terminer-en-tetes`, 'ose').expect(422);
    expect(sans.body).toMatchObject({ code: 'REGLE_METIER', champ: 'nombrePresents' });
    // Droit F-20 E : l'opérateur des notes reçoit 403 ; nombre négatif ou décimal refusé.
    await put(`${chemin}/presents`, 'osn', { nombre: copies }).expect(403);
    await put(`${chemin}/presents`, 'ose', { nombre: -1 }).expect(400);
    await put(`${chemin}/presents`, 'ose', { nombre: 1.5 }).expect(400);
    // Un émargé de plus que de copies : écart -1 signalé (alerte), la fin de saisie est acceptée (RG-56 non bloquant).
    const p = await put(`${chemin}/presents`, 'ose', { nombre: copies + 1, reference: 'EM-MB3' }).expect(200);
    expect(p.body.presents).toMatchObject({ nombre: copies + 1, reference: 'EM-MB3' });
    expect(p.body.compteurs).toMatchObject({ copies, presents: copies + 1, ecart: -1 });
    expect(p.body.alertes).toContain('ECART_PRESENTS_COPIES');
    await put(`${chemin}/presents`, 'ose', { nombre: copies, version: 1 }).expect(409);
    const t = await post(`${chemin}/terminer-en-tetes`, 'ose').expect(200);
    expect(t.body.enTetesTermines).not.toBeNull();
    // Saisie validée : la présence fait foi, elle ne se corrige plus sans renvoi en saisie (RG-59).
    const fige = await put(`${chemin}/presents`, 'ose', { nombre: copies }).expect(409);
    expect(fige.body.code).toBe('ETAT_INVALIDE');
    // RG-60 : renvoi en saisie de l'opérateur concerné, au droit F-25 V, avec motif.
    await post(`${chemin}/renvoyer-saisie`, 'osn', { cible: 'EN_TETES', motif: 'Écart avec la feuille' }).expect(403);
    await post(`${chemin}/renvoyer-saisie`, 're', { cible: 'EN_TETES' }).expect(400);
    const sansNotes = await post(`${chemin}/renvoyer-saisie`, 're', { cible: 'NOTES', motif: 'Écart avec la feuille' });
    expect(sansNotes.status).toBe(422);
    const r = await post(`${chemin}/renvoyer-saisie`, 're', {
      cible: 'EN_TETES',
      motif: 'Écart avec la feuille',
    }).expect(200);
    expect(r.body.enTetesTermines).toBeNull();
    const egal = await put(`${chemin}/presents`, 'ose', { nombre: copies, reference: 'EM-MB3' }).expect(200);
    expect(egal.body.compteurs).toMatchObject({ presents: copies, ecart: 0 });
    const journal = await db.journalAudit.findFirst({
      where: { objet: 'Epreuve', objetId: ep.MB3, action: 'EPREUVE_EN_TETES_RENVOYES' },
    });
    expect(journal?.motif).toBe('Écart avec la feuille');
  });

  it('notes manquantes saisies, fins de saisie enregistrées (RG-53), pointages (RG-31)', async () => {
    for (const [code, numero, note] of [
      ['MA1', '0403', '15'],
      ['MA1', '0600', '07.25'],
      ['MCOM', '0801', '13'],
    ] as const)
      await put(`/copies/${await copieDe(code, numero)}/note`, 'osn', { note, version: 0 }).expect(200);
    // Pointage des associations avant la fin de saisie des en-têtes : refusé.
    expect((await post(`/epreuves/${ep.MA1}/pointage-associations`, 'ose')).status).toBe(422);
    await terminerTout();
    const t = await get(`/epreuves/${ep.MA1}`, 're').expect(200);
    expect(t.body.enTetesTermines.par).toBeTruthy();
    expect(t.body.compteurs).toMatchObject({
      copies: 4,
      notees: 3,
      absentes: 1,
      sansNote: 0,
      annulees: 2,
      presents: 4,
      ecart: 0,
    });
    expect(t.body.presents).toMatchObject({ nombre: 4, reference: 'EM-MA1' });
    const liste = (await get(`/sessions/${sessionId}/epreuves`, 're').expect(200)).body as {
      id: string;
      compteurs: { ecart: number | null };
    }[];
    expect(liste.map((e) => e.compteurs.ecart)).toEqual([0, 0, 0]);
    // Associations : F-25 E (opérateurs) ; notes : F-25 V (responsable des examens), avec la fiche de report.
    await post(`/epreuves/${ep.MA1}/pointage-associations`, 're').expect(403);
    await post(`/epreuves/${ep.MA1}/pointage-notes`, 'osn', { referenceFicheReport: 'FR-1' }).expect(403);
    await post(`/epreuves/${ep.MA1}/pointage-notes`, 're', {}).expect(400);
    // Ni la saisie des notes (pas de lecture des associations, F-20 L), ni l'auteur des en-têtes (quatre yeux).
    await post(`/epreuves/${ep.MA1}/pointage-associations`, 'osn', { reference: 'COMMISSION-1' }).expect(403);
    const propre = await post(`/epreuves/${ep.MA1}/pointage-associations`, 'ose', { reference: 'COMMISSION-1' });
    expect([propre.status, propre.body.code]).toEqual([422, 'REGLE_METIER']);
    const a = await post(`/epreuves/${ep.MA1}/pointage-associations`, 'ose2', { reference: 'COMMISSION-1' }).expect(
      200,
    );
    expect(a.body.associationsPointees).toMatchObject({ reference: 'COMMISSION-1' });
    const n = await post(`/epreuves/${ep.MA1}/pointage-notes`, 're', { referenceFicheReport: 'FR-1' }).expect(200);
    expect(n.body.notesPointees).toMatchObject({ referenceFicheReport: 'FR-1' });
  });

  it('RG-56 : un écart émargés / copies ne bloque plus le contrôle ; un nombre non saisi, si', async () => {
    await db.epreuve.update({ where: { id: ep.MA1 }, data: { nombrePresents: 5 } });
    expect((await get(`/epreuves/${ep.MA1}`, 're').expect(200)).body.alertes).toContain('ECART_PRESENTS_COPIES');
    await db.epreuve.update({ where: { id: ep.MA1 }, data: { nombrePresents: null } });
    const sans = await post(`/sessions/${sessionId}/controler`, 're', { epreuveId: ep.MA1 }).expect(409);
    expect(sans.body.params.epreuves[0].motifs).toEqual(['PRESENTS_NON_SAISIS']);
    await db.epreuve.update({ where: { id: ep.MA1 }, data: { nombrePresents: 4 } });
  });

  it('contrôle d’une épreuve : session encore en SAISIE, grille de l’épreuve close', async () => {
    const s = await post(`/sessions/${sessionId}/controler`, 're', { epreuveId: ep.MA1 }).expect(200);
    expect(s.body.etat).toBe('SAISIE');
    const copie = await copieDe('MA1', '0403');
    const r = await put(`/copies/${copie}/note`, 'osn', { note: '16', version: 1, motif: 'Erreur de report' });
    expect(r.status).toBe(409);
    expect(r.body.message).toContain('la saisie est close');
    await post(`/epreuves/${ep.MA1}/terminer-en-tetes`, 'ose').expect(409);
    const presents = await put(`/epreuves/${ep.MA1}/presents`, 'ose', { nombre: 3 }).expect(409);
    expect(presents.body.message).toContain('la saisie est close');
    expect(
      (await post(`/sessions/${sessionId}/lever-anonymat`, 're', { motif: 'Levée de test', confirmation: 'LEVER' }))
        .body.code,
    ).toBe('ETAT_SESSION_INVALIDE');
    await post(`/sessions/${sessionId}/controler`, 're', { epreuveId: '00000000-0000-4000-8000-000000000000' }).expect(
      404,
    );
  });

  it('toutes les épreuves contrôlées : session CONTROLEE ; saisies refusées (409 ETAT_SESSION_INVALIDE)', async () => {
    await post(`/sessions/${sessionId}/controler`, 're', { version: 1 }).expect(409); // version périmée
    const s = await post(`/sessions/${sessionId}/controler`, 're').expect(200);
    expect(s.body.etat).toBe('CONTROLEE');
    const h = await post(`/epreuves/${ep.MA1}/copies`, 'ose', { numeroAnonymat: '0420', matricule: jeu.inconnu });
    expect([h.status, h.body.code]).toEqual([409, 'ETAT_SESSION_INVALIDE']);
    const n = await put(`/copies/${await copieDe('MB3', '0901')}/note`, 'osn', {
      note: '12',
      version: 1,
      motif: 'Correction',
    });
    expect([n.status, n.body.code]).toEqual([409, 'ETAT_SESSION_INVALIDE']);
  });

  it('critère 4 : levée refusée tant qu’une épreuve n’a pas ses deux pointages, avec la liste des épreuves', async () => {
    await post(`/sessions/${sessionId}/lever-anonymat`, 're', {
      motif: 'Levée de la session',
      confirmation: 'OUI',
    }).expect(400);
    await post(`/sessions/${sessionId}/lever-anonymat`, 'osn', {
      motif: 'Levée de la session',
      confirmation: 'LEVER',
    }).expect(403);
    const r = await post(`/sessions/${sessionId}/lever-anonymat`, 're', {
      motif: 'Levée de la session',
      confirmation: 'LEVER',
    });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('CONTROLE_MANQUANT');
    expect(r.body.params.epreuves.map((e: { code: string }) => e.code)).toEqual(['MB3', 'MCOM']);
  });

  it('critère 5 : renvoi en saisie motivé, correction « Écart fiche de report », pointage des notes à refaire', async () => {
    const r = await post(`/sessions/${sessionId}/renvoyer-saisie`, 're', {
      motif: 'Écart constaté par la commission',
      epreuveId: ep.MA1,
    });
    expect(r.status).toBe(200);
    expect(r.body.etat).toBe('SAISIE');
    expect(r.body.historique.at(-1)).toMatchObject({ etat: 'SAISIE', motif: 'Écart constaté par la commission' });
    expect(
      (await post(`/sessions/${sessionId}/renvoyer-saisie`, 're', { motif: 'Rien à renvoyer ici', epreuveId: ep.MA1 }))
        .status,
    ).toBe(409);
    const copie = await copieDe('MA1', '0403');
    await put(`/copies/${copie}/note`, 'osn', {
      note: '16',
      version: 1,
      motif: 'Écart fiche de report n° FR-1',
    }).expect(200);
    const e = await get(`/epreuves/${ep.MA1}`, 're').expect(200);
    expect(e.body.notesPointees).toBeNull();
    expect(e.body.notesTerminees).toBeNull();
    expect(e.body.associationsPointees).not.toBeNull();
  });

  it('pointages complets puis levée : ANONYMAT_LEVE, rapprochement, correspondance au seul droit F-20 V', async () => {
    await post(`/epreuves/${ep.MA1}/terminer-notes`, 'osn').expect(200);
    for (const code of ['MA1', 'MB3', 'MCOM']) {
      if (code !== 'MA1') await post(`/epreuves/${ep[code]}/pointage-associations`, 'ose2').expect(200);
      await post(`/epreuves/${ep[code]}/pointage-notes`, 're', { referenceFicheReport: `FR-${code}` }).expect(200);
    }
    // Levée par matière (décision du chef de produit du 18/12/2026) : MCOM, contrôlée et pointée, est levée seule
    // alors que MA1 est encore en saisie ; la session reste en SAISIE.
    const levee = { motif: 'Levée de la matière', confirmation: 'LEVER' };
    await post(`/epreuves/${ep.MCOM}/lever-anonymat`, 'osn', levee).expect(403);
    const manque = await post(`/epreuves/${ep.MA1}/lever-anonymat`, 're', levee).expect(409);
    expect(manque.body.params.epreuves[0]).toMatchObject({ code: 'MA1', controlee: false });
    const seule = await post(`/epreuves/${ep.MCOM}/lever-anonymat`, 're', levee).expect(200);
    expect(seule.body.session.etat).toBe('SAISIE');
    expect(seule.body.epreuves).toEqual([expect.objectContaining({ epreuveId: ep.MCOM, code: 'MCOM' })]);
    const leveeVue = (await get(`/epreuves/${ep.MCOM}`, 're').expect(200)).body;
    expect(leveeVue.anonymatLeve).toBe(true);
    // RG-60 : motif et alertes du moment conservés sur l'épreuve (zone « Observations » des PV).
    expect(leveeVue.levee).toMatchObject({ motif: 'Levée de la matière' });
    expect(Array.isArray(leveeVue.levee.alertes)).toBe(true);
    await post(`/epreuves/${ep.MCOM}/lever-anonymat`, 're', levee).expect(409);
    const renvoi = await post(`/sessions/${sessionId}/renvoyer-saisie`, 're', {
      motif: 'Trop tard pour renvoyer',
      epreuveId: ep.MCOM,
    });
    expect([renvoi.status, renvoi.body.message]).toEqual([409, expect.stringContaining('demande de correction')]);
    expect(await db.journalAudit.count({ where: { action: 'EPREUVE_ANONYMAT_LEVE', objetId: ep.MCOM } })).toBe(1);
    await post(`/sessions/${sessionId}/controler`, 're').expect(200);
    const r = await post(`/sessions/${sessionId}/lever-anonymat`, 're', {
      motif: 'Levée après double contrôle',
      confirmation: 'LEVER',
    });
    expect(r.status).toBe(200);
    expect(r.body.session.etat).toBe('ANONYMAT_LEVE');
    expect(r.body.session.frise[3].date).toBeTruthy();
    expect(r.body.epreuves.find((x: { code: string }) => x.code === 'MA1')).toEqual({
      epreuveId: ep.MA1,
      code: 'MA1',
      rattachees: 4,
      nonRattachees: 0,
    });
    // Critère 2 : grille en lecture seule ; la levée est journalisée.
    const n = await put(`/copies/${await copieDe('MA1', '0401')}/note`, 'osn', {
      note: '10',
      version: 2,
      motif: 'Après levée',
    });
    expect(n.body.code).toBe('ETAT_SESSION_INVALIDE');
    expect(await db.journalAudit.count({ where: { action: 'SESSION_ANONYMAT_LEVE', objetId: sessionId } })).toBe(1);
    // Après la levée : la grille reste anonyme, la correspondance reste au seul droit F-20 V.
    sansIdentite((await get(`/epreuves/${ep.MA1}/notes`, 'osn').expect(200)).body);
    sansIdentite((await get(`/epreuves/${ep.MA1}/copies`, 'ose').expect(200)).body);
    const complete = await get(`/epreuves/${ep.MA1}/copies`, 're').expect(200);
    expect(complete.body.find((x: { numeroAnonymat: string }) => x.numeroAnonymat === '0401').matricule).toBe(
      jeu.e.E1.matricule,
    );
    await post(`/sessions/${sessionId}/lever-anonymat`, 're', { motif: 'Seconde levée', confirmation: 'LEVER' }).expect(
      409,
    );
    // Rattachement encore permis après la levée (RG-39), par RE.
    expect(
      (await post(`/sessions/${sessionId}/renvoyer-saisie`, 're', { motif: 'Trop tard pour renvoyer' })).body.code,
    ).toBe('ETAT_SESSION_INVALIDE');
  });
});

describe('I2-02 table des états : chaque action routée, dans chaque état (permis → jamais 409 d’état ; sinon 409)', () => {
  it('session du semestre 2 : actions × états', async () => {
    const s = await post('/sessions', 're', { anneeId: jeu.anneeId, semestre: 2 }).expect(201);
    const id = s.body.id as string;
    const epreuve = (await get(`/sessions/${id}/epreuves`, 're').expect(200)).body[0].id as string;
    const auteur = (await db.utilisateur.findUniqueOrThrow({ where: { identifiant: 'ex.ose' } })).id;
    const copie = (n: string) =>
      db.copie.create({
        data: {
          epreuveId: epreuve,
          numeroAnonymat: n,
          matriculeSaisi: 'INCONNU',
          rattachement: 'MATRICULE_INCONNU',
          creeParId: auteur,
        },
      });
    const pourNote = await copie('0001');
    let numero = 100;
    const motif = 'Motif de la table des états';
    let bascule = false; // RG-65 : alterne le mode demandé (un mode identique est refusé en 422)
    const autreMode = () => {
      bascule = !bascule;
      return bascule ? 'SIMPLE' : 'PONDERE';
    };
    // Notes de TD (I2-03) : matière du semestre 2 de la formation L1.
    const ms2 = (await db.matiere.findFirstOrThrow({ where: { code: 'MS2', ue: { formationId: jeu.formationL1 } } }))
      .id;
    const td = `/matieres/${ms2}/notes-td`;
    // Requête d'étudiant sur la session (É-16) : traitée « non fondée » quand la session est publiée.
    const requete = await db.requete.create({
      data: { inscriptionId: jeu.e.E1.inscriptionId, sessionId: id, matiereId: ms2, motif, recueParId: auteur },
    });
    const appels: Record<ActionSession, (() => request.Test) | null> = {
      GENERER_EPREUVES: () => post(`/sessions/${id}/epreuves/generer`, 'cisi'),
      FIXER_INTERVALLE: () => put(`/epreuves/${epreuve}/intervalle`, 'cisi', { debut: '0001', fin: '0999' }),
      SAISIR_EN_TETE: () =>
        post(`/epreuves/${epreuve}/copies`, 'ose', {
          numeroAnonymat: String((numero += 1)).padStart(4, '0'),
          matricule: jeu.inconnu,
        }),
      SAISIR_PRESENTS: () => put(`/epreuves/${epreuve}/presents`, 'ose', { nombre: (numero += 1) }),
      TERMINER_EN_TETES: () => post(`/epreuves/${epreuve}/terminer-en-tetes`, 'ose'),
      ANNULER_EN_TETE: () => post(`/copies/${pourNote.id}/annuler`, 're', { motif }),
      RATTACHER_EN_TETE: () =>
        post(`/copies/${pourNote.id}/rattacher`, 're', { inscriptionId: jeu.e.E2.inscriptionId, motif }),
      SAISIR_NOTE: () => put(`/copies/${pourNote.id}/note`, 'osn', { note: '10', version: 0 }),
      TERMINER_NOTES: () => post(`/epreuves/${epreuve}/terminer-notes`, 'osn'),
      POINTER_ASSOCIATIONS: () => post(`/epreuves/${epreuve}/pointage-associations`, 'ose2'),
      POINTER_NOTES: () => post(`/epreuves/${epreuve}/pointage-notes`, 're', { referenceFicheReport: 'FR-T' }),
      CONTROLER: () => post(`/sessions/${id}/controler`, 're'),
      RENVOYER_SAISIE: () => post(`/sessions/${id}/renvoyer-saisie`, 're', { motif }),
      LEVER_ANONYMAT: () => post(`/sessions/${id}/lever-anonymat`, 're', { motif, confirmation: 'LEVER' }),
      LEVER_ANONYMAT_EPREUVE: () => post(`/epreuves/${epreuve}/lever-anonymat`, 're', { motif, confirmation: 'LEVER' }),
      RENVOYER_OPERATEUR: () => post(`/epreuves/${epreuve}/renvoyer-saisie`, 're', { cible: 'EN_TETES', motif }),
      SAISIR_NOTE_TD: () => put(`${td}/${jeu.e.E1.inscriptionId}`, 'cisi', { controleContinu: '10', version: 0 }),
      TERMINER_NOTES_TD: () => post(`${td}/terminer`, 'cisi'),
      IMPORTER_NOTES_TD: null,
      CORRIGER_NOTE_TD_VALIDEE: () =>
        post(`${td}/${jeu.e.E1.inscriptionId}/corriger`, 're', { controleContinu: '11', version: 1, motif }),
      VALIDER_NOTES_TD: () => post(`${td}/valider`, 're'),
      CALCULER: () => post(`/sessions/${id}/calculer`, 'cisi'),
      CHANGER_MODE_CALCUL: () => post(`/sessions/${id}/mode-calcul`, 'cisi', { modeCalcul: autreMode(), motif }),
      CREER_RATTRAPAGE: () => post(`/sessions/${id}/rattrapage`, 'cisi'),
      DEMANDER_CORRECTION: null, // demandes-correction.spec.ts (droit par objet, vérifié par le service)
      APPLIQUER_CORRECTION: null,
      // Session normale (RG-10) : PV provisoire, décisions du jury et délibération refusés en 422 (deliberationNonPrevue)
      // dans tous les états ; leur table est vide pour une session non délibérée.
      EDITER_PV_PROVISOIRE: () => post(`/sessions/${id}/pv-provisoire`, 're', { motif }),
      SAISIR_DECISIONS: () =>
        post(`/sessions/${id}/decisions`, 'sj', {
          portee: 'MATIERE',
          referenceId: ms2,
          borneInferieure: '9.5',
          borneSuperieure: '10',
          noteAttribuee: '10',
          dateJury: '2026-12-23',
          motif,
        }),
      DELIBERER: () => post(`/sessions/${id}/deliberer`, 'sj', { motif }),
      // Sans fichier : dans un état permis, 422 (PDF absent) ; hors état, 409 ETAT_SESSION_INVALIDE d'abord.
      DEPOSER_ELEMENTS_SIGNES: () =>
        http()
          .post(api(`/sessions/${id}/elements-deliberation`))
          .set('Cookie', c['sj']!)
          .field('reference', 'DELIB-TEST'),
      DEMANDER_PUBLICATION: () => post(`/sessions/${id}/publication/demande`, 're', { motif }),
      PUBLIER: () => post(`/sessions/${id}/publier`, 'rf', { motif }),
      TRAITER_REQUETE: () =>
        post(`/requetes/${requete.id}/traiter`, 're', { version: 1, decision: 'NON_FONDEE', motif }),
      VERROUILLER: () => post(`/sessions/${id}/verrouiller`, 're', { motif }),
      DEMANDER_REOUVERTURE: () => post(`/sessions/${id}/reouverture/demande`, 're', { motif }),
      ROUVRIR: () => post(`/sessions/${id}/rouvrir`, 'rf', { motif }),
    };
    const ecarts: string[] = [];
    const normale = { deliberee: false }; // session normale, jeu de règles par défaut (RG-10)
    for (const etat of ORDRE_ETATS) {
      for (const [action, appel] of Object.entries(appels) as [ActionSession, (() => request.Test) | null][]) {
        expect(appel === null).toBe(!ACTIONS_SESSION[action].routee);
        if (!appel) continue;
        await db.session.update({ where: { id }, data: { etat } });
        const r = await appel();
        const refusEtat = r.status === 409 && r.body.code === 'ETAT_SESSION_INVALIDE';
        if (etatsPermis(action, normale).length === 0) {
          if (r.status !== 422) ecarts.push(`${action} en ${etat} : ${r.status} ${r.body.code ?? ''}`);
          continue;
        }
        if (refusEtat === estPermise(action, etat, normale))
          ecarts.push(`${action} en ${etat} : ${r.status} ${r.body.code ?? ''}`);
        if (refusEtat) expect(r.body.params).toMatchObject({ action, etat });
      }
    }
    expect(ecarts).toEqual([]);
  }, 120_000);
});
