// Feuille de présence d'une épreuve (É-17, décisions du 18/12/2026 et du 23/12/2026) : éditée par GS et RE (F-43 E,
// F-44 E), refusée à OSE et OSN ; inscrits à la matière (programme utilisable), au choix d'une formation, mention des
// non-autorisés, signature à la remise et observations, aucun numéro d'anonymat ; lecture par un enseignant limitée
// à ses matières (RG-40). Le travailleur des tâches reste
// arrêté : chaque document est produit en appelant le service des éditions ; le HTML imprimé est inspecté.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import ExcelJS from 'exceljs';
import request from 'supertest';
import type { Etablissement, PrismaClient } from '../../src/generated/prisma/client.js';
import { EditionsService } from '../../src/editions/editions.service.js';
import { chromiumDisponible, NavigateurPdf, type OptionsImpression } from '../../src/editions/navigateur.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

const AVEC_CHROMIUM = chromiumDisponible();
const cas = (nom: string, f: () => Promise<void>) => it(nom, f, 60_000);

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
let editions: EditionsService;
let ancienne: Etablissement;
const stockage = mkdtempSync(join(tmpdir(), 'fseg-feuille-presence-'));
const c: Record<string, string> = {};
const ids: Record<string, string> = {};
let html = '';
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;
const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);

const COMPTES: Record<string, string[]> = {
  gs: ['GS'],
  re: ['RE'],
  ose: ['OSE'],
  osn: ['OSN'],
  ens: ['ENS'],
  ens2: ['ENS'],
};

let session = '';
let epreuve = '';
let salle = '';

async function produire(editionId: string): Promise<string> {
  html = '';
  await editions.produire(editionId, async () => undefined);
  return html;
}

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000', CHEMIN_STOCKAGE: stockage });
  editions = app.get(EditionsService);
  const navigateur = app.get(NavigateurPdf);
  const imprimer = navigateur.imprimer.bind(navigateur);
  navigateur.imprimer = async (h: string, o: OptionsImpression) => {
    html = h;
    return AVEC_CHROMIUM ? imprimer(h, o) : Buffer.from('%PDF-1.4 essai');
  };
  let auteur = '';
  for (const [nom, profils] of Object.entries(COMPTES)) {
    ids[nom] = await preparerCompte(db, `fp.${nom}`, { profils });
    auteur ||= ids[nom];
    c[nom] = await connecter(app, `fp.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  ancienne = await db.etablissement.findFirstOrThrow({ where: { enVigueur: true } });

  await post('/programmes/generer', 'gs', { annee: jeu.anneeId }).expect(200);
  session = (await post('/sessions', 're', { anneeId: jeu.anneeId, semestre: 1 }).expect(201)).body.id;
  const epreuves = (await get(`/sessions/${session}/epreuves`, 're').expect(200)).body as {
    id: string;
    codeMatiere: string;
  }[];
  epreuve = epreuves.find((e) => e.codeMatiere === 'MA1')!.id;
  salle = `Amphi ${jeu.libelle}`;
  const s = await db.salle.create({ data: { nom: salle, capacite: 120 } });
  await db.epreuve.update({ where: { id: epreuve }, data: { salleId: s.id, date: new Date('2002-01-15T08:00:00Z') } });

  // Enseignant affecté à MA1 (RG-40) ; ens2 n'a aucune affectation.
  await db.enseignant.updateMany({
    where: { utilisateurId: { in: [ids.ens!, ids.ens2!] } },
    data: { utilisateurId: null },
  });
  const ens = await db.enseignant.create({
    data: { code: `FP-${jeu.libelle}`, nom: 'RESPONSABLE', prenoms: 'Presence', utilisateurId: ids.ens },
  });
  await db.affectationEnseignement.create({
    data: {
      matiereId: (await db.epreuve.findUniqueOrThrow({ where: { id: epreuve } })).matiereId,
      enseignantId: ens.id,
      role: 'RESPONSABLE',
      dateDebut: new Date('2001-10-01'),
      statut: 'VALIDEE',
      creeParId: auteur,
    },
  });
}, 120_000);

afterAll(async () => {
  await db.etablissement.updateMany({ where: { enVigueur: true }, data: { enVigueur: false } });
  await db.etablissement.update({ where: { id: ancienne.id }, data: { enVigueur: true } });
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
  rmSync(stockage, { recursive: true, force: true });
});

describe('FEUILLE_PRESENCE : catalogue et droits (F-43 E, F-44 E)', () => {
  cas('au catalogue de RE et GS, avec session, épreuve et salle ; absente pour OSE et OSN', async () => {
    const catalogue = async (compte: string) =>
      (await get('/editions/catalogue', compte).expect(200)).body as {
        type: string;
        fonction: string;
        formats: string[];
        definitivePermise: boolean;
        definitiveImposee: boolean;
        parametres: { nom: string; type: string; obligatoire: boolean; source: string | null; libelle: string }[];
      }[];
    const re = (await catalogue('re')).find((e) => e.type === 'FEUILLE_PRESENCE');
    expect(re).toMatchObject({
      fonction: 'F-43',
      formats: ['pdf', 'xlsx'],
      definitivePermise: true,
      definitiveImposee: false,
      libelle: 'Feuille de présence',
    });
    expect(re!.parametres).toEqual([
      { nom: 'session', type: 'session', obligatoire: true, source: '/sessions', libelle: "Session d'examen" },
      {
        nom: 'epreuve',
        type: 'epreuve',
        obligatoire: true,
        source: '/sessions/{session}/epreuves',
        libelle: 'Épreuve',
      },
      { nom: 'formation', type: 'formation', obligatoire: false, source: null, libelle: 'Formation' },
      { nom: 'salle', type: 'texte', obligatoire: false, source: null, libelle: 'Salle' },
    ]);
    expect((await catalogue('gs')).map((e) => e.type)).toContain('FEUILLE_PRESENCE');
    expect((await catalogue('ose')).map((e) => e.type)).not.toContain('FEUILLE_PRESENCE');
    expect((await catalogue('osn')).map((e) => e.type)).not.toContain('FEUILLE_PRESENCE');
  });

  cas(
    'demandes : OSE et OSN refusés (403), paramètres invalides (400), épreuve inconnue (404) ou hors session (422)',
    async () => {
      const demande = (compte: string, parametres: object) =>
        post('/editions', compte, { type: 'FEUILLE_PRESENCE', parametres });
      for (const compte of ['ose', 'osn'])
        expect((await demande(compte, { session, epreuve }).expect(403)).body.code).toBe('DROIT_INSUFFISANT');
      expect((await demande('re', { epreuve }).expect(400)).body.champ).toBe('parametres.session');
      await demande('re', { session, epreuve, autre: 1 }).expect(400);
      const inconnu = '00000000-0000-4000-8000-000000000000';
      await demande('re', { session, epreuve: inconnu }).expect(404);
      await demande('re', { session, epreuve, formation: inconnu }).expect(404);
      const r = await demande('gs', { session: inconnu, epreuve }).expect(422);
      expect(r.body).toMatchObject({ code: 'REGLE_METIER', champ: 'parametres.epreuve' });
    },
  );
});

describe('FEUILLE_PRESENCE : contenu', () => {
  let editionId = '';

  cas(
    'RE : inscrits à la matière triés par nom, non-autorisé signalé, aucun anonymat, salle de l’épreuve',
    async () => {
      editionId = (
        await post('/editions', 're', { type: 'FEUILLE_PRESENCE', parametres: { session, epreuve } }).expect(202)
      ).body.editionId;
      const h = await produire(editionId);
      expect(h).toContain('FEUILLE DE PRÉSENCE');
      for (const attendu of [
        `Année académique :</span> ${jeu.libelle}`,
        'Semestre :</span> 1',
        'Session :</span> Normale',
        'UE de rattachement :</span> UE1A — UE UE1A (6 crédits)',
        'Matière :</span> MA1 — Matière MA1 (3 crédits)',
        "Date de l'épreuve :</span> 15/01/2002",
        `Salle :</span> ${salle}`,
        'Signature à la remise',
        'Observations',
        'Nombre de présents : ________',
        'Surveillant 1 (nom et signature)',
        'Surveillant 2 (nom et signature)',
      ])
        expect(h).toContain(attendu.replace("'", '&#39;'));
      // E1, E2, E7 (L1, programme utilisable) ; E3 redoublant au programme non validé, E4 et E6 (L3) : absents.
      for (const e of [jeu.e.E1, jeu.e.E2, jeu.e.E7]) expect(h).toContain(e.matricule);
      for (const e of [jeu.e.E3, jeu.e.E4, jeu.e.E6]) expect(h).not.toContain(e.matricule);
      expect(h.indexOf(jeu.e.E1.matricule)).toBeLessThan(h.indexOf(jeu.e.E2.matricule));
      expect(h.indexOf(jeu.e.E2.matricule)).toBeLessThan(h.indexOf(jeu.e.E7.matricule));
      // E2 n'a rien payé : seul non autorisé.
      expect((h.match(/Non autorisé à composer/g) ?? []).length).toBe(1);
      const ligneE2 = h.slice(h.indexOf(jeu.e.E2.matricule), h.indexOf('</tr>', h.indexOf(jeu.e.E2.matricule)));
      expect(ligneE2).toContain('Non autorisé à composer');
      expect(h).toContain('dont non autorisés à composer : 1');
      expect(h).not.toContain('N° d&#39;anonymat');
      expect(h).not.toContain('N° de table / copie');
      expect(h).toContain('class="filigrane"'); // provisoire par défaut
    },
  );

  cas('GS : salle saisie, définitif en PDF, anglais ; Excel aux mêmes colonnes', async () => {
    const d = await post('/editions', 'gs', {
      type: 'FEUILLE_PRESENCE',
      parametres: { session, epreuve, salle: 'Salle B12' },
      definitive: true,
      langue: 'en',
    }).expect(202);
    const h = await produire(d.body.editionId);
    expect(h).toContain('ATTENDANCE SHEET');
    expect(h).toContain('Room:</span> Salle B12');
    expect(h).toContain('Not authorised to sit');
    const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: d.body.editionId } });
    expect(doc.reference).toMatch(/-LST-\d{4}-\d{4}$/);

    const x = await post('/editions', 'gs', {
      type: 'FEUILLE_PRESENCE',
      parametres: { session, epreuve },
      format: 'xlsx',
    }).expect(202);
    await editions.produire(x.body.editionId, async () => undefined);
    const fichier = await db.documentEdite.findUniqueOrThrow({ where: { id: x.body.editionId } });
    const classeur = new ExcelJS.Workbook();
    await classeur.xlsx.readFile(fichier.fichierChemin!);
    const lignes: unknown[][] = [];
    classeur.worksheets[0]!.eachRow((r) => lignes.push((r.values as unknown[]).slice(1)));
    expect(lignes).toContainEqual([
      'N°',
      'Matricule',
      'Noms et prénoms',
      'Formation',
      'Signature à la remise',
      'Observations',
    ]);
    const e2 = lignes.find((l) => l[1] === jeu.e.E2.matricule)!;
    expect(e2[5]).toBe('Non autorisé à composer');
    expect(lignes).toContainEqual(['Nombre de présents : ________']);
    expect(JSON.stringify(lignes)).not.toContain(jeu.e.E3.matricule);
  });

  cas('par formation : seuls les inscrits de la formation choisie ; formation imprimée au cartouche', async () => {
    const l1 = await post('/editions', 're', {
      type: 'FEUILLE_PRESENCE',
      parametres: { session, epreuve, formation: jeu.formationL1 },
    }).expect(202);
    const h1 = await produire(l1.body.editionId);
    for (const e of [jeu.e.E1, jeu.e.E2, jeu.e.E7]) expect(h1).toContain(e.matricule);
    for (const e of [jeu.e.E3, jeu.e.E4, jeu.e.E6]) expect(h1).not.toContain(e.matricule);
    const l3 = await post('/editions', 're', {
      type: 'FEUILLE_PRESENCE',
      parametres: { session, epreuve, formation: jeu.formationL3 },
    }).expect(202);
    const h3 = await produire(l3.body.editionId);
    for (const e of [jeu.e.E1, jeu.e.E2, jeu.e.E4, jeu.e.E6, jeu.e.E7]) expect(h3).not.toContain(e.matricule);
    expect(h3).toContain('Nombre d&#39;inscrits : 0');
    expect(h3).not.toContain('Formations :</span> —');
  });

  cas('lecture : l’enseignant de la matière la consulte ; un enseignant hors périmètre est refusé (403)', async () => {
    await get(`/editions/${editionId}`, 'ens').expect(200);
    const refus = await get(`/editions/${editionId}`, 'ens2').expect(403);
    expect(refus.body).toMatchObject({ code: 'DROIT_INSUFFISANT' });
    const liste = (await get('/editions?limite=50', 'ens2').expect(200)).body as { id: string }[];
    expect(liste.map((e) => e.id)).not.toContain(editionId);
    const visibles = (await get('/editions?limite=50', 'ens').expect(200)).body as { id: string }[];
    expect(visibles.map((e) => e.id)).toContain(editionId);
    // OSE lit les listes (F-43 L) ; OSN non.
    await get(`/editions/${editionId}`, 'ose').expect(200);
    await get(`/editions/${editionId}`, 'osn').expect(403);
  });
});
