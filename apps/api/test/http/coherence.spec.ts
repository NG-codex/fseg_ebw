// Cohérence des effectifs d'une épreuve (RG-58 ; É-10, É-12) : inscrits ≥ solvables ≥ présents ≥ copies, en-têtes =
// copies ; proposition directe de l'inscrit manquant quand une seule copie reste sans étudiant, arbitrage du
// responsable des examens à partir de deux. Les réponses de cohérence ne portent aucune identité ; la liste des
// inscrits sans en-tête ne porte aucun numéro d'anonymat et suit la séparation des saisies (RG-39).
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const c: Record<string, string> = {}; // cookies par compte
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;
const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);
const put = (chemin: string, compte: string, corps: object) =>
  http().put(api(chemin)).set('Cookie', c[compte]!).send(corps);

// Un profil chacun, plus un agent qui cumule les deux saisies (séparation épreuve par épreuve, RG-50).
const COMPTES: Record<string, string[]> = {
  ose: ['OSE'],
  osn: ['OSN'],
  re: ['RE'],
  gs: ['GS'],
  agent: ['OSE', 'OSN'],
};
const INCONNU = '00000000-0000-4000-8000-000000000000';

let sessionId = '';
const ep: Record<string, string> = {}; // épreuves par code de matière

interface Coherence {
  epreuveId: string;
  codeMatiere: string;
  effectifs: { inscrits: number; solvables: number; presents: number | null; copies: number; enTetes: number };
  controles: { code: string; etat: string; ecart: number | null }[];
  identification: {
    copiesNonRattachees: number;
    enTetesRestants: number | null;
    candidats: number;
    resolution: string;
  };
}
interface SansEnTete {
  inscriptionId: string;
  matricule: string;
  noms: string;
  prenoms: string;
  formation: string;
  autorise: boolean;
}

const coherence = async (code: string, compte = 're'): Promise<Coherence> =>
  (await get(`/epreuves/${ep[code]}/coherence`, compte).expect(200)).body;
const sansEnTete = async (code: string, compte = 're'): Promise<SansEnTete[]> =>
  (await get(`/epreuves/${ep[code]}/sans-en-tete`, compte).expect(200)).body;
const etats = (x: Coherence) => Object.fromEntries(x.controles.map((k) => [k.code, k.etat]));
const ecarts = (x: Coherence) => Object.fromEntries(x.controles.map((k) => [k.code, k.ecart]));
const enTete = (code: string, numeroAnonymat: string, matricule: string) =>
  post(`/epreuves/${ep[code]}/copies`, 'ose', { numeroAnonymat, matricule }).expect(201);
const presents = (code: string, nombre: number) => put(`/epreuves/${ep[code]}/presents`, 'ose', { nombre }).expect(200);
const CONFORMES = {
  SOLVABLES_INSCRITS: 'CONFORME',
  PRESENTS_SOLVABLES: 'CONFORME',
  COPIES_PRESENTS: 'CONFORME',
  EN_TETES_COPIES: 'CONFORME',
};

// Aucune valeur d'identité du jeu d'essai, aucun champ d'identité : la réponse ne porte que des nombres et des codes.
function sansIdentite(corps: unknown): void {
  const brut = JSON.stringify(corps);
  for (const e of Object.values(jeu.e))
    for (const x of [e.matricule, e.noms, e.inscriptionId, e.etudiantId]) expect(brut).not.toContain(x);
  expect(brut).not.toMatch(/matricule|noms|prenoms|inscription|etudiant|anonymat/i);
}

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  let auteur = '';
  for (const [nom, profils] of Object.entries(COMPTES)) {
    const id = await preparerCompte(db, `co.${nom}`, { profils });
    auteur ||= id;
    c[nom] = await connecter(app, `co.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  await post('/programmes/generer', 'gs', { annee: jeu.anneeId }).expect(200);
  sessionId = (await post('/sessions', 're', { anneeId: jeu.anneeId, semestre: 1 }).expect(201)).body.id;
  const epreuves = (await get(`/sessions/${sessionId}/epreuves`, 're').expect(200)).body;
  for (const e of epreuves as { id: string; codeMatiere: string }[]) ep[e.codeMatiere] = e.id;
}, 120_000);
afterAll(async () => {
  // Une seule année ouverte à la fois (É-03) : les années d'essai sont closes pour ne pas gêner les autres suites.
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

describe('RG-58 cohérence des effectifs : droits et forme des réponses', () => {
  it('cohérence d’une épreuve et d’une session au droit F-28 L ; 403 sans ce droit ; 404', async () => {
    for (const compte of ['ose', 'osn', 're']) {
      await get(`/epreuves/${ep.MB3}/coherence`, compte).expect(200);
      await get(`/sessions/${sessionId}/coherence`, compte).expect(200);
    }
    expect((await get(`/epreuves/${ep.MB3}/coherence`, 'gs').expect(403)).body.code).toBe('DROIT_INSUFFISANT');
    await get(`/sessions/${sessionId}/coherence`, 'gs').expect(403);
    await get(`/epreuves/${INCONNU}/coherence`, 're').expect(404);
    await get(`/sessions/${INCONNU}/coherence`, 're').expect(404);
    await http()
      .get(api(`/epreuves/${ep.MB3}/coherence`))
      .expect(401);
  });

  it('épreuve sans copie : inscrits et solvables comptés, contrôles en attente du nombre de présents', async () => {
    // MB3 : E4 et E6 (L3), tous deux en règle.
    expect(await coherence('MB3', 'osn')).toEqual({
      epreuveId: ep.MB3,
      codeMatiere: 'MB3',
      effectifs: { inscrits: 2, solvables: 2, presents: null, copies: 0, enTetes: 0 },
      controles: [
        { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
        { code: 'PRESENTS_SOLVABLES', etat: 'EN_ATTENTE', ecart: null },
        { code: 'COPIES_PRESENTS', etat: 'EN_ATTENTE', ecart: null },
        { code: 'EN_TETES_COPIES', etat: 'CONFORME', ecart: 0 },
      ],
      identification: { copiesNonRattachees: 0, enTetesRestants: null, candidats: 2, resolution: 'AUCUNE' },
    });
  });

  it('session : une ligne par épreuve, dans l’ordre des codes, sans aucune identité', async () => {
    const r = await get(`/sessions/${sessionId}/coherence`, 'osn').expect(200);
    // MA1 : E1, E2, E5, E7 (E3 redoublant au programme non validé) ; MCOM : les mêmes et E4, E6 ; E2 n'a rien payé.
    expect(
      (r.body as Coherence[]).map((x) => [x.codeMatiere, x.epreuveId, x.effectifs.inscrits, x.effectifs.solvables]),
    ).toEqual([
      ['MA1', ep.MA1, 4, 3],
      ['MB3', ep.MB3, 2, 2],
      ['MCOM', ep.MCOM, 6, 5],
    ]);
    sansIdentite(r.body);
  });

  it('inscrits sans en-tête au droit F-20 L (OSE, RE) : identité et inscription, jamais de numéro d’anonymat', async () => {
    for (const compte of ['ose', 're']) {
      const liste = await sansEnTete('MB3', compte);
      expect(liste).toEqual(
        [jeu.e.E4, jeu.e.E6].map((e) => ({
          inscriptionId: e.inscriptionId,
          matricule: e.matricule,
          noms: e.noms,
          prenoms: e.prenoms,
          formation: 'L3 CCA',
          autorise: true,
        })),
      );
    }
    // L'opérateur des notes n'a pas le droit F-20 : aucune identité ne lui est servie.
    expect((await get(`/epreuves/${ep.MB3}/sans-en-tete`, 'osn').expect(403)).body.code).toBe('DROIT_INSUFFISANT');
    await get(`/epreuves/${ep.MB3}/sans-en-tete`, 'gs').expect(403);
    await get(`/epreuves/${INCONNU}/sans-en-tete`, 're').expect(404);
  });
});

describe('RG-58 une copie à identifier : l’inscrit manquant est proposé', () => {
  it('dernier en-tête à saisir : le seul inscrit sans en-tête est proposé dès que le nombre de présents est connu', async () => {
    // RG-59 : le nombre d'émargés est saisi avant tout en-tête ; sans lui, l'en-tête est refusé.
    const refus = await post(`/epreuves/${ep.MB3}/copies`, 'ose', {
      numeroAnonymat: '0301',
      matricule: jeu.e.E4.matricule,
    });
    expect([refus.status, refus.body.champ]).toEqual([422, 'nombrePresents']);
    await presents('MB3', 2);
    await enTete('MB3', '0301', jeu.e.E4.matricule);
    const x = await coherence('MB3');
    expect(x.effectifs).toEqual({ inscrits: 2, solvables: 2, presents: 2, copies: 1, enTetes: 1 });
    expect(etats(x)).toEqual(CONFORMES);
    expect(x.identification).toEqual({
      copiesNonRattachees: 0,
      enTetesRestants: 1,
      candidats: 1,
      resolution: 'PROPOSITION',
    });
    expect((await sansEnTete('MB3', 'ose')).map((e) => e.matricule)).toEqual([jeu.e.E6.matricule]);
  });

  it('1 copie sans étudiant et 1 seul inscrit sans en-tête : PROPOSITION, alerte « en-têtes = copies »', async () => {
    const saisi = await enTete('MB3', '0302', jeu.inconnu);
    expect(saisi.body.rattachement).toBe('MATRICULE_INCONNU');
    const x = await coherence('MB3', 'ose');
    expect(x.effectifs).toEqual({ inscrits: 2, solvables: 2, presents: 2, copies: 2, enTetes: 1 });
    expect(etats(x)).toEqual({ ...CONFORMES, EN_TETES_COPIES: 'ALERTE' });
    expect(ecarts(x).EN_TETES_COPIES).toBe(1);
    expect(x.identification).toEqual({
      copiesNonRattachees: 1,
      enTetesRestants: 0,
      candidats: 1,
      resolution: 'PROPOSITION',
    });
    sansIdentite(x);
  });

  it('plus de copies que de présents : alerte, et plus de proposition (la copie est peut-être en trop)', async () => {
    await presents('MB3', 1);
    const x = await coherence('MB3');
    expect(etats(x)).toEqual({ ...CONFORMES, COPIES_PRESENTS: 'ALERTE', EN_TETES_COPIES: 'ALERTE' });
    expect(ecarts(x).COPIES_PRESENTS).toBe(1);
    expect(x.identification.resolution).toBe('ARBITRAGE');
  });

  it('plus de présents que de solvables : alerte ; un en-tête restant et une copie sans étudiant : arbitrage', async () => {
    await presents('MB3', 3);
    const x = await coherence('MB3');
    expect(etats(x)).toEqual({ ...CONFORMES, PRESENTS_SOLVABLES: 'ALERTE', EN_TETES_COPIES: 'ALERTE' });
    expect(ecarts(x).PRESENTS_SOLVABLES).toBe(1);
    expect(x.identification).toEqual({
      copiesNonRattachees: 1,
      enTetesRestants: 1,
      candidats: 1,
      resolution: 'ARBITRAGE',
    });
    await presents('MB3', 2);
    expect((await coherence('MB3')).identification.resolution).toBe('PROPOSITION');
  });

  it('le responsable des examens rattache la copie à l’inscrit proposé : tout redevient conforme', async () => {
    const [propose, ...autres] = await sansEnTete('MB3');
    expect(autres).toEqual([]);
    expect(propose).toMatchObject({ inscriptionId: jeu.e.E6.inscriptionId, matricule: jeu.e.E6.matricule });
    const copie = await db.copie.findFirstOrThrow({ where: { epreuveId: ep.MB3!, numeroAnonymat: '0302' } });
    const corps = { inscriptionId: propose!.inscriptionId, motif: 'Seul inscrit attendu sans en-tête (RG-58)' };
    // Le rattachement reste celui d'É-10 : droit de contrôle (F-20 V), motif, jamais par l'auteur de l'en-tête.
    await post(`/copies/${copie.id}/rattacher`, 'ose', corps).expect(403);
    const r = await post(`/copies/${copie.id}/rattacher`, 're', corps).expect(200);
    expect(r.body).toMatchObject({ rattachement: 'RATTACHEE', matricule: jeu.e.E6.matricule });
    const x = await coherence('MB3');
    expect(x.effectifs).toEqual({ inscrits: 2, solvables: 2, presents: 2, copies: 2, enTetes: 2 });
    expect(etats(x)).toEqual(CONFORMES);
    expect(x.identification).toEqual({
      copiesNonRattachees: 0,
      enTetesRestants: 0,
      candidats: 0,
      resolution: 'AUCUNE',
    });
    expect(await sansEnTete('MB3')).toEqual([]);
  });
});

describe('RG-58 deux copies à identifier ou plus : le responsable des examens tranche', () => {
  it('2 copies sans étudiant : ARBITRAGE ; les candidats sont listés par nom, avec leur autorisation', async () => {
    await presents('MCOM', 6); // RG-59 : émargés avant tout en-tête
    await enTete('MCOM', '0401', jeu.e.E1.matricule);
    await enTete('MCOM', '0402', jeu.inconnu);
    await enTete('MCOM', '0403', `${jeu.inconnu}B`);
    const x = await coherence('MCOM');
    expect(x.effectifs).toEqual({ inscrits: 6, solvables: 5, presents: 6, copies: 3, enTetes: 1 });
    expect(etats(x)).toMatchObject({ SOLVABLES_INSCRITS: 'CONFORME', EN_TETES_COPIES: 'ALERTE' });
    expect(ecarts(x).EN_TETES_COPIES).toBe(2);
    expect(x.identification).toEqual({
      copiesNonRattachees: 2,
      enTetesRestants: 3,
      candidats: 5,
      resolution: 'ARBITRAGE',
    });
    const candidats = await sansEnTete('MCOM');
    expect(candidats.map((e) => [e.matricule, e.formation, e.autorise])).toEqual([
      [jeu.e.E2.matricule, 'L1 SEG', false], // n'a rien payé
      [jeu.e.E4.matricule, 'L3 CCA', true],
      [jeu.e.E5.matricule, 'L1 SEG', true],
      [jeu.e.E6.matricule, 'L3 CCA', true],
      [jeu.e.E7.matricule, 'L1 SEG', true],
    ]);
    // Chaque ligne : identité et inscription, rien d'autre (aucun numéro d'anonymat).
    for (const e of candidats)
      expect(Object.keys(e).sort()).toEqual(['autorise', 'formation', 'inscriptionId', 'matricule', 'noms', 'prenoms']);
  });

  it('un non-autorisé compose, tous présents : plus de présents que de solvables', async () => {
    const saisi = await enTete('MCOM', '0404', jeu.e.E2.matricule);
    expect(saisi.body.composeSansAutorisation).toBe(true);
    await presents('MCOM', 6);
    const x = await coherence('MCOM');
    expect(x.effectifs).toEqual({ inscrits: 6, solvables: 5, presents: 6, copies: 4, enTetes: 2 });
    expect(etats(x)).toEqual({ ...CONFORMES, PRESENTS_SOLVABLES: 'ALERTE', EN_TETES_COPIES: 'ALERTE' });
    expect(ecarts(x)).toMatchObject({ PRESENTS_SOLVABLES: 1, COPIES_PRESENTS: 0, EN_TETES_COPIES: 2 });
    expect(x.identification).toEqual({
      copiesNonRattachees: 2,
      enTetesRestants: 2,
      candidats: 4,
      resolution: 'ARBITRAGE',
    });
  });

  it('une copie annulée ne compte plus : ni copie, ni en-tête', async () => {
    const copie = await db.copie.findFirstOrThrow({ where: { epreuveId: ep.MCOM!, numeroAnonymat: '0403' } });
    await post(`/copies/${copie.id}/annuler`, 're', { motif: 'En-tête saisi deux fois' }).expect(200);
    const x = await coherence('MCOM');
    expect(x.effectifs).toMatchObject({ copies: 3, enTetes: 2 });
    expect(x.identification).toMatchObject({ copiesNonRattachees: 1, enTetesRestants: 3, candidats: 4 });
  });
});

describe('RG-58 séparation des saisies (RG-39, RG-50) et cas limites', () => {
  it('qui a saisi des notes de l’épreuve ne lit pas ses inscrits sans en-tête avant la levée d’anonymat', async () => {
    await presents('MA1', 1); // RG-59
    await enTete('MA1', '0501', jeu.e.E1.matricule);
    const copie = await db.copie.findFirstOrThrow({ where: { epreuveId: ep.MA1!, numeroAnonymat: '0501' } });
    await put(`/copies/${copie.id}/note`, 'agent', { note: '12', version: 0 }).expect(200);
    const refus = await get(`/epreuves/${ep.MA1}/sans-en-tete`, 'agent').expect(403);
    expect(refus.body.code).toBe('SEPARATION_ANONYMAT');
    // Les nombres, eux, restent lisibles, et les autres épreuves ne sont pas concernées.
    expect((await coherence('MA1', 'agent')).effectifs).toMatchObject({ inscrits: 4, solvables: 3, copies: 1 });
    await get(`/epreuves/${ep.MCOM}/sans-en-tete`, 'agent').expect(200);
    // E5 a acquis MA1 (RG-20) : attendu d'après son programme, il ne peut pas avoir d'en-tête.
    expect((await sansEnTete('MA1', 'ose')).map((e) => e.matricule)).toEqual(
      [jeu.e.E2, jeu.e.E5, jeu.e.E7].map((e) => e.matricule),
    );
    // Anonymat levé : la séparation n'a plus d'objet.
    await db.epreuve.update({ where: { id: ep.MA1! }, data: { anonymatLeve: true } });
    await get(`/epreuves/${ep.MA1}/sans-en-tete`, 'agent').expect(200);
    await db.epreuve.update({ where: { id: ep.MA1! }, data: { anonymatLeve: false } });
  });

  it('session sans épreuve : liste vide ; rattrapage sans calcul de la session normale : aucun inscrit attendu', async () => {
    const rattrapage = await db.session.create({ data: { anneeId: jeu.anneeId, semestre: 2, type: 'RATTRAPAGE' } });
    expect((await get(`/sessions/${rattrapage.id}/coherence`, 're').expect(200)).body).toEqual([]);
    const ms2 = await db.matiere.findFirstOrThrow({
      where: { code: 'MS2', ue: { formationId: jeu.formationL1 } },
    });
    const e = await db.epreuve.create({
      data: { sessionId: rattrapage.id, matiereId: ms2.id, codeMatiere: 'MS2' },
    });
    const r = await get(`/sessions/${rattrapage.id}/coherence`, 're').expect(200);
    expect(r.body).toEqual([
      {
        epreuveId: e.id,
        codeMatiere: 'MS2',
        effectifs: { inscrits: 0, solvables: 0, presents: null, copies: 0, enTetes: 0 },
        controles: [
          { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
          { code: 'PRESENTS_SOLVABLES', etat: 'EN_ATTENTE', ecart: null },
          { code: 'COPIES_PRESENTS', etat: 'EN_ATTENTE', ecart: null },
          { code: 'EN_TETES_COPIES', etat: 'CONFORME', ecart: 0 },
        ],
        identification: { copiesNonRattachees: 0, enTetesRestants: null, candidats: 0, resolution: 'AUCUNE' },
      },
    ]);
    expect((await get(`/epreuves/${e.id}/sans-en-tete`, 're').expect(200)).body).toEqual([]);
  });
});
