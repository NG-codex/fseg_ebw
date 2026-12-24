// É-17 centre des éditions (I1-10) sur le jeu de données de développement : catalogue filtré par droits, demande
// d'édition (202 { editionId, tacheId }), suivi de la tâche jusqu'à TERMINEE, téléchargement, vérification d'un
// document définitif par sa référence, droits par type. Le travailleur des tâches est démarré par ce fichier
// (TACHES_ACTIVES=true) ; les tests du PDF réel ne tournent que si Chromium est installé.
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import ExcelJS from 'exceljs';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { chromiumDisponible } from '../../src/editions/navigateur.js';
import { semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
const stockage = mkdtempSync(join(tmpdir(), 'fseg-editions-'));
const cookies: Record<string, string> = {};
const http = () => request(app.getHttpServer());

// Réponse binaire (PDF, classeur) lue en Buffer par supertest.
const binaire = (res: request.Response, fin: (e: Error | null, corps?: Buffer) => void) => {
  const morceaux: Buffer[] = [];
  res.on('data', (m: Buffer) => morceaux.push(m));
  res.on('end', () => fin(null, Buffer.concat(morceaux)));
};

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  // Tâches laissées par d'autres fichiers de tests : écartées, ce fichier ne traite que les siennes.
  await db.tacheDifferee.updateMany({
    where: { statut: { in: ['EN_ATTENTE', 'EN_COURS'] } },
    data: { statut: 'ANNULEE' },
  });
  app = await demarrerApplicationTest({
    // Phase 3 livrée : la liste des paiements (phase 3) est au catalogue et se produit ; son refus en phase 1 est
    // vérifié par resultats.spec.ts.
    PHASE_LIVREE: '3',
    CONNEXIONS_PAR_MINUTE_ET_IP: '10000',
    TACHES_ACTIVES: 'true',
    TACHES_INTERVALLE_MS: '100',
    CHEMIN_STOCKAGE: stockage,
  });
  for (const p of ['GS', 'OSE', 'OSN', 'RF', 'ADM']) {
    await preparerCompte(db, `test.ed.${p.toLowerCase()}`, { profils: [p] });
    cookies[p] = await connecter(app, `test.ed.${p.toLowerCase()}`);
  }
  await preparerCompte(db, 'test.ed.gs.en', { profils: ['GS'], langue: 'EN' });
  cookies.GS_EN = await connecter(app, 'test.ed.gs.en');
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
  rmSync(stockage, { recursive: true, force: true });
});

async function demander(profil: string, corps: object): Promise<{ editionId: string; tacheId: string }> {
  const r = await http().post('/api/v1/editions').set('Cookie', cookies[profil]!).send(corps);
  expect(r.status).toBe(202);
  return r.body as { editionId: string; tacheId: string };
}

// Interroge GET /taches/{id} comme l'interface, jusqu'à la fin de la tâche.
async function attendre(
  tacheId: string,
  profil = 'GS',
): Promise<{ etat: string; pourcentage: number; erreur?: { code: string; message: string } }> {
  for (let i = 0; i < 300; i++) {
    const r = await http().get(`/api/v1/taches/${tacheId}`).set('Cookie', cookies[profil]!).expect(200);
    if (r.body.etat === 'TERMINEE' || r.body.etat === 'ECHEC') return r.body;
    await new Promise((f) => setTimeout(f, 100));
  }
  throw new Error(`tâche ${tacheId} non terminée`);
}

async function telecharger(editionId: string, profil = 'GS'): Promise<request.Response> {
  return http()
    .get(`/api/v1/editions/${editionId}/fichier`)
    .set('Cookie', cookies[profil]!)
    .buffer(true)
    .parse(binaire);
}

async function lireClasseur(contenu: Buffer): Promise<ExcelJS.Workbook> {
  const c = new ExcelJS.Workbook();
  await c.xlsx.load(contenu as unknown as ArrayBuffer);
  return c;
}

const valeurs = (f: ExcelJS.Worksheet) => {
  const lignes: unknown[][] = [];
  f.eachRow((r) => lignes.push((r.values as unknown[]).slice(1)));
  return lignes;
};

describe('É-17 catalogue et droits par type (critère 3)', () => {
  it('le gestionnaire de scolarité voit les trois listes, la feuille de présence, le relevé de notes et les PV des notes, avec leurs paramètres déclarés', async () => {
    const r = await http().get('/api/v1/editions/catalogue').set('Cookie', cookies.GS!).expect(200);
    expect(r.body.map((e: { type: string }) => e.type).sort()).toEqual([
      'FEUILLE_PRESENCE',
      'LISTE_AUTORISES',
      'LISTE_ETUDIANTS',
      'LISTE_PAIEMENTS',
      'PV_NOTES_TD', // F-41 E (23/12/2026)
      'PV_RECAPITULATIF', // PV par formation, F-41 E (23/12/2026)
      'PV_RECAPITULATIF_CYCLE', // PV de synthèse, F-41 E (I3-05)
      'PV_SYNTHESE_GENERALE',
      'PV_SYNTHESE_SEMESTRIELLE',
      'RELEVE_NOTES',
      'RESULTATS_MATIERE', // F-41 E (23/12/2026)
    ]);
    const autorises = r.body.find((e: { type: string }) => e.type === 'LISTE_AUTORISES');
    expect(autorises).toMatchObject({ fonction: 'F-43', formats: ['pdf', 'xlsx'], libelle: 'Autorisés à composer' });
    expect(autorises.parametres[0]).toMatchObject({ nom: 'semestre', obligatoire: true, libelle: 'Semestre' });
    // Liste des paiements : éditée au droit F-47 E (statistiques des paiements), lue au droit F-14 L.
    expect(r.body.find((e: { type: string }) => e.type === 'LISTE_PAIEMENTS')).toMatchObject({
      phase: 3,
      fonction: 'F-47',
    });
  });

  it('un profil sans droit d’éditer les listes n’a pas les listes ; sans F-44, la route est refusée', async () => {
    const ose = await http().get('/api/v1/editions/catalogue').set('Cookie', cookies.OSE!).expect(200);
    expect(ose.body.map((e: { type: string }) => e.type)).toEqual(['NOTES_TD']); // sa liste de contrôle (I2-09)
    const rf = await http().get('/api/v1/editions/catalogue').set('Cookie', cookies.RF!).expect(200);
    // RF tire les PV (F-41 E et F-44 E, décision de l'utilisateur du 23/12/2026), pas les listes.
    expect(rf.body.map((e: { type: string }) => e.type)).toEqual([
      'RESULTATS_MATIERE',
      'PV_NOTES_TD',
      'PV_RECAPITULATIF',
      'PV_SYNTHESE_SEMESTRIELLE',
      'PV_SYNTHESE_GENERALE',
      'PV_RECAPITULATIF_CYCLE',
    ]);
    await http().get('/api/v1/editions/catalogue').set('Cookie', cookies.ADM!).expect(403);
  });

  it('POST /editions : 403 sans F-43 E (OSE, RF), 403 sans F-44 (ADM)', async () => {
    for (const p of ['OSE', 'RF', 'ADM']) {
      const r = await http()
        .post('/api/v1/editions')
        .set('Cookie', cookies[p]!)
        .send({ type: 'LISTE_ETUDIANTS', parametres: {}, format: 'xlsx' })
        .expect(403);
      expect(r.body.code).toBe('DROIT_INSUFFISANT');
    }
  });

  it('demande invalide : type inconnu (422), paramètre hors bornes (400 sur parametres.semestre), Excel définitif (422)', async () => {
    const gs = cookies.GS!;
    let r = await http().post('/api/v1/editions').set('Cookie', gs).send({ type: 'PV_UE', parametres: {} }).expect(422);
    expect(r.body).toMatchObject({ code: 'REGLE_METIER', champ: 'type' });
    r = await http()
      .post('/api/v1/editions')
      .set('Cookie', gs)
      .send({ type: 'LISTE_AUTORISES', parametres: { semestre: 3 } })
      .expect(400);
    expect(r.body).toMatchObject({ code: 'VALIDATION', champ: 'parametres.semestre' });
    r = await http()
      .post('/api/v1/editions')
      .set('Cookie', gs)
      .send({ type: 'LISTE_ETUDIANTS', parametres: {}, definitive: true, format: 'xlsx' })
      .expect(422);
    expect(r.body.champ).toBe('definitive');
    await http()
      .post('/api/v1/editions')
      .set('Cookie', gs)
      .send({ type: 'LISTE_ETUDIANTS', format: 'docx' })
      .expect(400);
  });
});

describe('É-17 éditions Excel par la file des tâches (202, suivi, téléchargement)', () => {
  it('LISTE_AUTORISES en Excel : autorisés et non autorisés sur deux feuilles, montants en nombres', async () => {
    const { editionId, tacheId } = await demander('GS', {
      type: 'LISTE_AUTORISES',
      parametres: { semestre: 1 },
      langue: 'fr',
      format: 'XLSX',
    });
    const tache = await attendre(tacheId);
    expect(tache).toMatchObject({ etat: 'TERMINEE', pourcentage: 100 });
    const ed = await http().get(`/api/v1/editions/${editionId}`).set('Cookie', cookies.GS!).expect(200);
    // Numéro de la version en vigueur : une autre suite (établissement) peut en avoir validé une nouvelle.
    const enVigueur = await db.etablissement.findFirstOrThrow({ where: { enVigueur: true } });
    expect(ed.body).toMatchObject({
      type: 'LISTE_AUTORISES',
      format: 'xlsx',
      statut: 'PROVISOIRE',
      reference: expect.stringMatching(/-PROV-\d{4}-\d{4,}$/),
      fichierDisponible: true,
      versionEntete: enVigueur.numero,
      tacheId,
    });
    const f = await telecharger(editionId);
    expect(f.status).toBe(200);
    expect(f.headers['cache-control']).toBe('no-store');
    expect(
      createHash('sha256')
        .update(f.body as Buffer)
        .digest('hex'),
    ).toBe(ed.body.empreinte);
    const c = await lireClasseur(f.body as Buffer);
    expect(c.worksheets.map((w) => w.name)).toEqual(['Liste', 'Non autorisés']);
    const autorises = valeurs(c.worksheets[0]!);
    const nonAutorises = valeurs(c.worksheets[1]!);
    expect(autorises[0]).toEqual(['Faculté des sciences économiques et de gestion']);
    expect(autorises[1]).toEqual(['LISTE DES ÉTUDIANTS AUTORISÉS À COMPOSER']);
    // Statut et référence sous le titre de chaque feuille, et au pied des feuilles imprimées (DA-82).
    const mention = `DOCUMENT PROVISOIRE · Réf. ${ed.body.reference}`;
    expect(autorises[2]).toEqual([mention]);
    expect(nonAutorises[2]).toEqual([mention]);
    expect(c.worksheets[0]!.headerFooter.oddFooter).toContain(mention);
    const entete = autorises.find((l) => l[0] === 'N°');
    expect(entete).toEqual([
      'N°',
      'Matricule',
      'Noms et prénoms',
      'Total payé (FCFA)',
      'Seuil (FCFA)',
      'Reste à payer (FCFA)',
      'Moratoire',
    ]);
    const ligne = (lignes: unknown[][], matricule: string) => lignes.find((l) => l[1] === matricule);
    expect(ligne(autorises, '26EM0001A')?.[3]).toBe(50000);
    expect(String(ligne(autorises, '26EM0038A')?.[6])).toMatch(/^Moratoire n° .+ jusqu'au \d{2}\/\d{2}\/\d{4}$/);
    expect(ligne(nonAutorises, '26EM0035A')?.[5]).toBe(25000);
    expect(ligne(autorises, '26EM0035A')).toBeUndefined();
  });

  it('LISTE_ETUDIANTS en anglais, filtrée sur L3 CCA : libellés anglais, cartouche, effectif', async () => {
    const { editionId, tacheId } = await demander('GS_EN', {
      type: 'LISTE_ETUDIANTS',
      parametres: { niveau: 'L3', specialite: 'CCA' },
      langue: 'en',
      format: 'xlsx',
    });
    expect((await attendre(tacheId, 'GS_EN')).etat).toBe('TERMINEE');
    const c = await lireClasseur((await telecharger(editionId, 'GS_EN')).body as Buffer);
    const lignes = valeurs(c.worksheets[0]!);
    expect(c.worksheets[0]!.name).toBe('List');
    expect(lignes[1]).toEqual(['LIST OF STUDENTS']);
    expect(lignes.find((l) => l[0] === 'Level:')?.[1]).toBeTruthy();
    const entete = lignes.findIndex((l) => l[0] === 'No.');
    expect(lignes[entete]).toEqual([
      'No.',
      'Registration no.',
      'Names and first names',
      'Sex',
      'Date of birth',
      'Field',
    ]);
    const donnees = lignes.slice(entete + 1).filter((l) => typeof l[0] === 'number');
    expect(donnees.length).toBeGreaterThan(0);
    expect(donnees.every((l) => /^\d{2}EM\d{4}[A-Z]$/.test(String(l[1])))).toBe(true);
    expect(donnees[0]![4]).toBeInstanceOf(Date);
    expect(lignes.some((l) => l[0] === `Number of students: ${donnees.length}`)).toBe(true);
  });

  it('LISTE_PAIEMENTS en Excel : reçus valides de la banque demandée, total', async () => {
    const { editionId, tacheId } = await demander('GS', {
      type: 'LISTE_PAIEMENTS',
      parametres: { banque: 'cca bank', du: '2000-01-01', au: '2099-12-31' },
      format: 'xlsx',
    });
    expect((await attendre(tacheId)).etat).toBe('TERMINEE');
    const lignes = valeurs((await lireClasseur((await telecharger(editionId)).body as Buffer)).worksheets[0]!);
    const donnees = lignes.filter((l) => typeof l[0] === 'number' && typeof l[9] === 'number');
    expect(donnees.length).toBeGreaterThan(50);
    expect(donnees.every((l) => l[6] === 'CCA Bank')).toBe(true);
    const total = donnees.reduce((s, l) => s + (l[9] as number), 0);
    expect(
      lignes.some(
        (l) => typeof l[0] === 'string' && l[0].startsWith('Total :') && l[0].replace(/\D/g, '') === String(total),
      ),
    ).toBe(true);
    expect(lignes.find((l) => l[0] === 'Période :')?.[1]).toBe('du 01/01/2000 au 31/12/2099');
  });

  it('erreur métier pendant la production (année inconnue) : tâche en ECHEC, message traduit, aucun fichier', async () => {
    const { editionId, tacheId } = await demander('GS', {
      type: 'LISTE_ETUDIANTS',
      parametres: { annee: '00000000-0000-4000-8000-000000000000' },
      format: 'xlsx',
    });
    const t = await attendre(tacheId);
    expect(t).toMatchObject({ etat: 'ECHEC', erreur: { code: 'INTROUVABLE' } });
    expect(t.erreur?.message).toMatch(/introuvable/);
    const f = await telecharger(editionId);
    expect(f.status).toBe(409);
    const brute = await db.tacheDifferee.findUniqueOrThrow({ where: { id: tacheId } });
    expect(brute.tentatives).toBe(1); // erreur métier : pas de nouvelle tentative
  });
});

describe('É-17 consultation, dernières éditions et suivi des tâches', () => {
  it('« Mes dernières éditions » : les éditions de l’auteur, les plus récentes d’abord, limitées', async () => {
    const r = await http().get('/api/v1/editions?auteur=moi&limite=2').set('Cookie', cookies.GS!).expect(200);
    expect(r.body).toHaveLength(2);
    expect(r.body[0].creeLe >= r.body[1].creeLe).toBe(true);
    expect(r.body.every((e: { auteur: string }) => e.auteur === 'Test TEST.ED.GS')).toBe(true);
    const autres = await http().get('/api/v1/editions?auteur=moi').set('Cookie', cookies.OSN!).expect(200);
    expect(autres.body).toEqual([]);
    const lecture = await http().get('/api/v1/editions').set('Cookie', cookies.RF!).expect(200);
    expect(lecture.body.length).toBeGreaterThan(0); // RF : F-43 L, consulte les listes éditées
  });

  it('consultation : l’auteur et un compte qui détient F-43 en lecture ; refusée aux autres (OSN : 403)', async () => {
    const [derniere] = (await http().get('/api/v1/editions?auteur=moi&limite=1').set('Cookie', cookies.GS!)).body as {
      id: string;
      tacheId: string;
    }[];
    await http().get(`/api/v1/editions/${derniere!.id}`).set('Cookie', cookies.RF!).expect(200);
    await http().get(`/api/v1/taches/${derniere!.tacheId}`).set('Cookie', cookies.RF!).expect(200);
    const r = await http().get(`/api/v1/editions/${derniere!.id}`).set('Cookie', cookies.OSN!).expect(403);
    expect(r.body.code).toBe('DROIT_INSUFFISANT');
    await http().get(`/api/v1/taches/${derniere!.tacheId}`).set('Cookie', cookies.OSN!).expect(403);
    await http().get(`/api/v1/editions/${derniere!.id}/fichier`).set('Cookie', cookies.OSN!).expect(403);
    await http().get(`/api/v1/editions/${derniere!.id}`).set('Cookie', cookies.ADM!).expect(403);
  });

  it('édition ou tâche inconnue : 404', async () => {
    const inconnu = '00000000-0000-4000-8000-000000000000';
    await http().get(`/api/v1/editions/${inconnu}`).set('Cookie', cookies.GS!).expect(404);
    await http().get(`/api/v1/taches/${inconnu}`).set('Cookie', cookies.GS!).expect(404);
  });

  it('vérification d’une référence inconnue : « Aucun document édité sous cette référence. », journalisée', async () => {
    const r = await http()
      .get('/api/v1/editions/verification?reference=fseg-lst-1999-9999')
      .set('Cookie', cookies.GS!)
      .expect(404);
    expect(r.body.message).toBe('Aucun document édité sous cette référence.');
    const ligne = await db.journalAudit.findFirst({ where: { action: 'EDITION_VERIFIEE' }, orderBy: { id: 'desc' } });
    expect(ligne).toMatchObject({ objetId: 'FSEG-LST-1999-9999', nouvelleValeur: { trouve: false } });
  });
});

// Tests du PDF réel : Chromium est nécessaire (`pnpm exec playwright install --with-deps chromium`).
const AVEC_CHROMIUM = chromiumDisponible();
if (!AVEC_CHROMIUM)
  console.warn(
    'Chromium absent : tests du PDF réel ignorés (lancer `pnpm --filter @fseg/api exec playwright install --with-deps chromium`).',
  );
const decrirePdf = AVEC_CHROMIUM ? describe : describe.skip;

decrirePdf('É-17 PDF réel (Chromium) : définitif archivé et vérifiable, provisoire', () => {
  it('LISTE_AUTORISES définitive : %PDF, empreinte, référence, archive AAAA/MM, journal, vérification', async () => {
    const { editionId, tacheId } = await demander('GS', {
      type: 'LISTE_AUTORISES',
      parametres: { semestre: 2, niveau: 'L1' },
      definitive: true,
    });
    expect((await attendre(tacheId)).etat).toBe('TERMINEE');
    const ed = (await http().get(`/api/v1/editions/${editionId}`).set('Cookie', cookies.GS!).expect(200)).body;
    expect(ed).toMatchObject({ statut: 'DEFINITIVE', format: 'pdf', definitive: true });
    // Préfixe : sigle de la faculté de la version de l'établissement en vigueur (une autre suite peut l'avoir changé).
    const enVigueur = await db.etablissement.findFirstOrThrow({ where: { enVigueur: true } });
    expect(ed.reference).toMatch(new RegExp(`^${enVigueur.sigleFaculte}-LST-\\d{4}-\\d{4}$`));
    const f = await telecharger(editionId);
    expect(f.status).toBe(200);
    expect(f.headers['content-type']).toMatch(/application\/pdf/);
    const pdf = f.body as Buffer;
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    expect(createHash('sha256').update(pdf).digest('hex')).toBe(ed.empreinte);
    const brut = await db.documentEdite.findUniqueOrThrow({ where: { id: editionId } });
    expect(brut.fichierChemin).toMatch(new RegExp(`editions/\\d{4}/\\d{2}/${editionId}\\.pdf$`));
    const journal = await db.journalAudit.findFirst({ where: { action: 'EDITION_DEFINITIVE', objetId: editionId } });
    expect(journal?.nouvelleValeur).toMatchObject({
      reference: ed.reference,
      empreinte: ed.empreinte,
      versionEntete: enVigueur.numero,
    });
    // Non autorisés sur une nouvelle page : au moins deux pages.
    expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBeGreaterThanOrEqual(2);

    const v = await http()
      .get(`/api/v1/editions/verification?reference=${ed.reference.toLowerCase()}`)
      .set('Cookie', cookies.RF!)
      .expect(200);
    expect(v.body).toMatchObject({
      editionId,
      reference: ed.reference,
      empreinte: ed.empreinte,
      type: 'LISTE_AUTORISES',
    });

    expect(v.body.statut).toBe('DEFINITIVE');

    // Deux éditions définitives : deux références qui se suivent.
    const second = await demander('GS', { type: 'LISTE_ETUDIANTS', parametres: {}, definitive: true });
    expect((await attendre(second.tacheId)).etat).toBe('TERMINEE');
    const ref2 = (await http().get(`/api/v1/editions/${second.editionId}`).set('Cookie', cookies.GS!)).body.reference;
    expect(Number(ref2.slice(-4))).toBe(Number(ed.reference.slice(-4)) + 1);
  }, 60_000);

  it('LISTE_ETUDIANTS provisoire en anglais : %PDF, référence PROV vérifiable comme provisoire, rangée à part', async () => {
    const { editionId, tacheId } = await demander('GS_EN', {
      type: 'LISTE_ETUDIANTS',
      parametres: { niveau: 'L1' },
      langue: 'en',
    });
    expect((await attendre(tacheId, 'GS_EN')).etat).toBe('TERMINEE');
    const f = await telecharger(editionId, 'GS_EN');
    expect((f.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    const brut = await db.documentEdite.findUniqueOrThrow({ where: { id: editionId } });
    expect(brut).toMatchObject({ definitif: false, langue: 'EN' });
    expect(brut.reference).toMatch(/-PROV-\d{4}-\d{4,}$/);
    const v = await http()
      .get(`/api/v1/editions/verification?reference=${brut.reference}`)
      .set('Cookie', cookies.RF!)
      .expect(200);
    expect(v.body).toMatchObject({ editionId, statut: 'PROVISOIRE' });
    expect(brut.fichierChemin).toContain(join('editions', 'provisoires'));
  }, 60_000);
});
