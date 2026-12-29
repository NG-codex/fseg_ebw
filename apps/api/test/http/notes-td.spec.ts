// É-09 notes de TD et import NOTES_TD (I2-03 ; F-16 à F-19 ; RG-01, RG-20, RG-40, RG-51, RG-53) : critères
// d'acceptation 1, 3 à 7 (le critère 2, navigation au clavier, relève de l'interface), sur le jeu d'essai du circuit
// de l'examen (année propre à chaque exécution, close en fin de suite).
import type { NestExpressApplication } from '@nestjs/platform-express';
import ExcelJS from 'exceljs';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { chromiumDisponible, NavigateurPdf, type OptionsImpression } from '../../src/editions/navigateur.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const c: Record<string, string> = {};
let html = ''; // dernier document imprimé (fiche de notation)
const AVEC_CHROMIUM = chromiumDisponible();
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;
// osere : cumul OSE + RE (AGENT_CISI, EQUIPE_REDUITE), qui saisit (F-16 E) et valide (F-18 V) — quatre yeux.
const COMPTES: Record<string, string[]> = {
  ose: ['OSE'],
  re: ['RE'],
  ens: ['ENS'],
  gs: ['GS'],
  osn: ['OSN'],
  osere: ['OSE', 'RE'],
};

const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);
const put = (chemin: string, compte: string, corps: object) =>
  http().put(api(chemin)).set('Cookie', c[compte]!).send(corps);

// Matières : MA1 (L1, S1, présence + CC), MCOM de L3 (CC_SEUL), MCOM de L1 (import), MB3 (sans TD).
const mat: Record<'MA1' | 'MCOM3' | 'MCOM1' | 'MB3', string> = { MA1: '', MCOM3: '', MCOM1: '', MB3: '' };
const td = (m: string) => `/matieres/${m}/notes-td`;

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  const navigateur = app.get(NavigateurPdf);
  const imprimer = navigateur.imprimer.bind(navigateur);
  navigateur.imprimer = async (h: string, o: OptionsImpression) => {
    html = h;
    return AVEC_CHROMIUM ? imprimer(h, o) : Buffer.from('%PDF-1.4 essai');
  };
  const ids: Record<string, string> = {};
  for (const [nom, profils] of Object.entries(COMPTES)) {
    ids[nom] = await preparerCompte(db, `td.${nom}`, { profils });
    c[nom] = await connecter(app, `td.${nom}`);
  }
  jeu = await creerJeuExamen(db, ids.ose!);
  const matiere = (code: string, formationId: string) =>
    db.matiere.findFirstOrThrow({ where: { code, ue: { formationId } } });
  mat.MA1 = (await matiere('MA1', jeu.formationL1)).id;
  mat.MCOM1 = (await matiere('MCOM', jeu.formationL1)).id;
  mat.MCOM3 = (await matiere('MCOM', jeu.formationL3)).id;
  mat.MB3 = (await matiere('MB3', jeu.formationL3)).id;
  await db.matiere.update({ where: { id: mat.MCOM3 }, data: { modeTd: 'CC_SEUL' } });
  await db.matiere.update({ where: { id: mat.MB3 }, data: { avecTd: false, poidsTd: 0, poidsEe: 100 } });
  // Programmes (RG-19) : E3 redoublant au programme non validé, E5 a acquis MA1 (RG-20).
  const ligne = (inscriptionId: string, matiereId: string) =>
    db.ligneProgramme.create({ data: { inscriptionId, matiereId, type: 'COURANTE', creeParId: ids.ose! } });
  for (const e of ['E1', 'E2', 'E3', 'E5', 'E7'] as const) await ligne(jeu.e[e].inscriptionId, mat.MA1);
  for (const e of ['E1', 'E2', 'E7'] as const) await ligne(jeu.e[e].inscriptionId, mat.MCOM1);
  for (const e of ['E4', 'E6'] as const) await ligne(jeu.e[e].inscriptionId, mat.MCOM3);
  // Enseignant du compte td.ens : chargé de TD de MA1, affectation validée (RG-40).
  await db.enseignant.updateMany({ where: { utilisateurId: ids.ens }, data: { utilisateurId: null } });
  const ens = await db.enseignant.create({
    data: {
      code: `ENS-${String(Date.now() % 1e8).padStart(8, '0')}`,
      nom: 'TDTEST',
      prenoms: 'Chargé',
      utilisateurId: ids.ens!,
    },
  });
  await db.affectationEnseignement.create({
    data: {
      matiereId: mat.MA1,
      enseignantId: ens.id,
      role: 'CHARGE_TD',
      dateDebut: new Date('2001-10-01'),
      statut: 'VALIDEE',
      creeParId: ids.ose!,
      valideParId: ids.ose!,
    },
  });
}, 120_000);

afterAll(async () => {
  // Une seule année ouverte à la fois (É-03) : l'année d'essai est close pour ne pas gêner les autres suites.
  await db.anneeAcademique.update({ where: { id: jeu.anneeId }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

describe('É-09 grille des notes de TD', () => {
  it('grille de MA1 : étudiants du programme utilisable hors acquis, bornes, droits par profil', async () => {
    const g = (await get(td(mat.MA1), 'ose').expect(200)).body;
    expect(g.lignes.map((l: { matricule: string }) => l.matricule).sort()).toEqual(
      [jeu.e.E1.matricule, jeu.e.E2.matricule, jeu.e.E7.matricule].sort(),
    );
    expect(g.matiere.bornes).toEqual({ presenceMax: 8, controleContinuMax: 12 });
    expect(g.compteurs).toEqual({ etudiants: 3, saisis: 0, manquants: 3 });
    expect(g.enseignants.chargesTd).toEqual(['Chargé TDTEST']);
    expect(g.droits).toMatchObject({ saisir: true, importer: true, terminer: true, valider: false });
    expect(g.etat).toMatchObject({ statut: 'EN_SAISIE', terminee: null, validee: null });
    await get(td(mat.MA1), 'gs').expect(403);
    await get(td(mat.MA1), 'osn').expect(403);
    const re = (await get(td(mat.MA1), 're').expect(200)).body;
    expect(re.droits.saisir).toBe(false);
    expect(re.raisonsNonValidable.map((r: { code: string }) => r.code)).toEqual(
      expect.arrayContaining(['NOTES_MANQUANTES', 'SAISIE_NON_TERMINEE']),
    );
    expect(re.raisonsNonValidable[0].message).toBeTruthy();
  });

  it('critère 1 : 8,5 en présence → « Maximum 8. », rien n’est enregistré', async () => {
    const r = await put(`${td(mat.MA1)}/${jeu.e.E1.inscriptionId}`, 'ose', {
      presenceParticipation: '8,5',
      version: 0,
    }).expect(422);
    expect(r.body).toMatchObject({ code: 'REGLE_METIER', champ: 'presenceParticipation', message: 'Maximum 8.' });
    const cc = await put(`${td(mat.MA1)}/${jeu.e.E1.inscriptionId}`, 'ose', { controleContinu: 12.5, version: 0 });
    expect(cc.body).toMatchObject({ champ: 'controleContinu', message: 'Maximum 12.' });
    await put(`${td(mat.MA1)}/${jeu.e.E1.inscriptionId}`, 'ose', { controleContinu: '10.555', version: 0 }).expect(400);
    await put(`${td(mat.MA1)}/${jeu.e.E1.inscriptionId}`, 'ose', { version: 0 }).expect(400);
    expect(await db.noteTd.count({ where: { matiereId: mat.MA1 } })).toBe(0);
  });

  it('saisie cellule par cellule, correction motivée en nouvelle version, historique (critère 3)', async () => {
    const chemin = `${td(mat.MA1)}/${jeu.e.E1.inscriptionId}`;
    const v1 = (await put(chemin, 'ose', { presenceParticipation: '6,5', version: 0 }).expect(200)).body;
    expect(v1).toMatchObject({ presenceParticipation: '6.50', controleContinu: null, total: null, version: 1 });
    expect((await db.jeuRegles.findFirstOrThrow({ where: { anneeId: jeu.anneeId } })).fige).toBe(true); // RG-45 § 6
    const v2 = (await put(chemin, 'ose', { controleContinu: '10', version: 1 }).expect(200)).body;
    expect(v2).toMatchObject({ presenceParticipation: '6.50', controleContinu: '10.00', total: '16.50', version: 2 });
    const sansMotif = await put(chemin, 'ose', { controleContinu: '11', version: 2 }).expect(400);
    expect(sansMotif.body.champ).toBe('motif');
    expect((await put(chemin, 'ose', { controleContinu: '11', version: 1, motif: 'Erreur de report' })).body.code).toBe(
      'VERSION_PERIMEE',
    );
    const v3 = (await put(chemin, 'ose', { controleContinu: '11', version: 2, motif: 'Erreur de report' }).expect(200))
      .body;
    expect(v3).toMatchObject({ total: '17.50', version: 3 });
    // Même valeur : rien n'est écrit.
    expect((await put(chemin, 'ose', { controleContinu: '11', version: 3 }).expect(200)).body.version).toBe(3);
    const h = (await get(`${chemin}/historique`, 're').expect(200)).body;
    expect(h.map((v: { version: number }) => v.version)).toEqual([1, 2, 3]);
    expect(h[2]).toMatchObject({ motif: 'Erreur de report', total: '17.50', importee: false });
    expect(h[0].auteur).toContain('TD.OSE');
    expect(await db.journalAudit.count({ where: { action: 'NOTE_TD_CORRIGEE', objet: 'NoteTd' } })).toBeGreaterThan(0);
  });

  it('étudiant hors programme (422) ou ayant acquis la matière (MATIERE_ACQUISE)', async () => {
    const hors = await put(`${td(mat.MA1)}/${jeu.e.E4.inscriptionId}`, 'ose', { controleContinu: '5', version: 0 });
    expect(hors.status).toBe(422);
    expect(hors.body.code).toBe('REGLE_METIER');
    const acquis = await put(`${td(mat.MA1)}/${jeu.e.E5.inscriptionId}`, 'ose', { controleContinu: '5', version: 0 });
    expect(acquis.body.code).toBe('MATIERE_ACQUISE');
    const redoublant = await put(`${td(mat.MA1)}/${jeu.e.E3.inscriptionId}`, 'ose', {
      controleContinu: '5',
      version: 0,
    });
    expect(redoublant.status).toBe(422);
  });

  it('critère 5 : ENS voit ses seules matières, en lecture seule (saisieTdParEnseignant = false)', async () => {
    const liste = (await get(`/notes-td?annee=${jeu.anneeId}`, 'ens').expect(200)).body;
    expect(liste.map((m: { id: string }) => m.id)).toEqual([mat.MA1]);
    const g = (await get(td(mat.MA1), 'ens').expect(200)).body;
    expect(g.droits).toMatchObject({ saisir: false, importer: false, terminer: false });
    const r = await put(`${td(mat.MA1)}/${jeu.e.E2.inscriptionId}`, 'ens', { controleContinu: '5', version: 0 });
    expect(r.status).toBe(403);
    await get(td(mat.MCOM3), 'ens').expect(403);
    const tous = (await get(`/notes-td?annee=${jeu.anneeId}`, 'ose').expect(200)).body.map((m: { id: string }) => m.id);
    expect(tous).toEqual(expect.arrayContaining([mat.MA1, mat.MCOM1, mat.MCOM3]));
    expect(tous).not.toContain(mat.MB3);
    expect((await get(`/notes-td?annee=${jeu.anneeId}&semestre=2`, 'ose').expect(200)).body).toHaveLength(1);
  });

  it('critère 6 : CC_SEUL sans colonne de présence ; 13,5 → TD 13,50', async () => {
    const g = (await get(td(mat.MCOM3), 'ose').expect(200)).body;
    expect(g.matiere).toMatchObject({ modeTd: 'CC_SEUL', bornes: { presenceMax: null, controleContinuMax: 20 } });
    const chemin = `${td(mat.MCOM3)}/${jeu.e.E4.inscriptionId}`;
    const p = await put(chemin, 'ose', { presenceParticipation: '5', controleContinu: '10', version: 0 }).expect(422);
    expect(p.body.champ).toBe('presenceParticipation');
    const r = (await put(chemin, 'ose', { controleContinu: '13,5', version: 0 }).expect(200)).body;
    expect(r).toMatchObject({ presenceParticipation: null, controleContinu: '13.50', total: '13.50' });
  });

  it('matière sans TD : « Cette matière n’a pas de TD. »', async () => {
    const r = await get(td(mat.MB3), 'ose').expect(422);
    expect(r.body.message).toBe("Cette matière n'a pas de TD.");
    await get(td('00000000-0000-4000-8000-000000000000'), 'ose').expect(404);
  });
});

describe('É-09 fiche de notation à remplir (F-19 L)', () => {
  it('OSE et l’enseignant de la matière l’impriment ; autre matière et OSN refusés', async () => {
    const r = await get(`${td(mat.MA1)}/fiche?langue=fr`, 'ose')
      .buffer(true)
      .expect(200);
    expect(r.headers['content-type']).toContain('application/pdf');
    expect(r.headers['content-disposition']).toContain('fiche-notation-td-MA1.pdf');
    await get(`${td(mat.MA1)}/fiche`, 'ens').expect(200);
    await get(`${td(mat.MCOM3)}/fiche`, 'ens').expect(403);
    await get(`${td(mat.MA1)}/fiche`, 'osn').expect(403);
    await get(`${td(mat.MB3)}/fiche`, 'ose').expect(422);
  });

  it('étudiants de la grille, barème, cases vides même avec des notes saisies ; aucun document enregistré', async () => {
    const avant = await db.documentEdite.count({ where: { parametres: { path: ['matiere'], equals: mat.MA1 } } });
    const g = (await get(td(mat.MA1), 'ose').expect(200)).body;
    expect(g.compteurs.saisis).toBeGreaterThan(0);
    await get(`${td(mat.MA1)}/fiche?langue=fr`, 'ose').expect(200);
    for (const l of g.lignes) expect(html).toContain(l.matricule);
    expect(html).toContain('Présence et participation /8');
    expect(html).toContain('Contrôle continu /12');
    expect(html).toContain('Total TD /20');
    const cases = [...html.matchAll(/<td class="[^"]*emargement[^"]*">([^<]*)<\/td>/g)].map((x) => x[1]!.trim());
    expect(cases).toEqual(Array(g.lignes.length * 3).fill(''));
    expect(await db.documentEdite.count({ where: { parametres: { path: ['matiere'], equals: mat.MA1 } } })).toBe(avant);
    // TD sans présences (CC_SEUL) : une seule colonne sur 20 ; langue anglaise.
    await get(`${td(mat.MCOM3)}/fiche?langue=en`, 'ose').expect(200);
    expect(html).toContain('Continuous assessment /20');
    expect(html).not.toContain('Attendance and participation');
  });
});

describe('É-09 fin de saisie (RG-53), validation et correction après validation', () => {
  it('critère 4 et 7 : validation refusée tant qu’il manque des notes ou que la saisie n’est pas terminée', async () => {
    const m = td(mat.MA1);
    expect((await post(`${m}/valider`, 're').expect(422)).body.params).toEqual({ manquants: 2 });
    await post(`${m}/valider`, 'ose').expect(403);
    for (const e of ['E2', 'E7'] as const)
      await put(`${m}/${jeu.e[e].inscriptionId}`, 'ose', {
        presenceParticipation: '7',
        controleContinu: '9.25',
        version: 0,
      }).expect(200);
    const nonTerminee = await post(`${m}/valider`, 're').expect(422);
    expect(nonTerminee.body.message).toContain('Terminez');
    // Terminer la saisie, puis une correction rouvre la saisie (nouvelle impression).
    const t = (await post(`${m}/terminer`, 'ose').expect(200)).body;
    expect(t.etat.terminee).not.toBeNull();
    await put(`${m}/${jeu.e.E7.inscriptionId}`, 'ose', {
      controleContinu: '9.5',
      version: 1,
      motif: 'Relecture de la fiche',
    }).expect(200);
    expect((await get(m, 'ose').expect(200)).body.etat.terminee).toBeNull();
    expect(await db.journalAudit.count({ where: { action: 'NOTES_TD_ROUVERTES', objetId: mat.MA1 } })).toBe(1);
    const terminee = (await post(`${m}/terminer`, 'ose').expect(200)).body;
    const avant = (await get(m, 're').expect(200)).body;
    expect(avant.droits.valider).toBe(true);
    expect(avant.raisonsNonValidable).toEqual([]);
    await post(`${m}/valider`, 're', { version: terminee.etat.version - 1 }).expect(409);
    const v = (await post(`${m}/valider`, 're', { version: terminee.etat.version }).expect(200)).body;
    expect(v.etat.statut).toBe('VALIDEE');
    expect(v.lignes.every((l: { validee: boolean }) => l.validee)).toBe(true);
    expect((await post(`${m}/valider`, 're').expect(409)).body.code).toBe('ETAT_INVALIDE');
    expect(await db.journalAudit.count({ where: { action: 'NOTES_TD_VALIDEES', objetId: mat.MA1 } })).toBe(1);
  });

  it('après validation : OSE ne saisit plus ; RE corrige avec motif, la matière reste validée', async () => {
    const m = td(mat.MA1);
    const chemin = `${m}/${jeu.e.E2.inscriptionId}`;
    expect(
      (await put(chemin, 'ose', { controleContinu: '8', version: 1, motif: 'Essai par OSE après validation' })).body
        .code,
    ).toBe('ETAT_INVALIDE');
    await post(`${chemin}/corriger`, 're', { controleContinu: '8', version: 1 }).expect(400);
    await post(`${chemin}/corriger`, 'ose', { controleContinu: '8', version: 1, motif: 'Requête fondée' }).expect(403);
    const r = (
      await post(`${chemin}/corriger`, 're', { controleContinu: '8', version: 1, motif: 'Requête fondée' }).expect(200)
    ).body;
    expect(r).toMatchObject({ total: '15.00', version: 2, validee: true });
    const g = (await get(m, 're').expect(200)).body;
    expect(g.etat).toMatchObject({ statut: 'VALIDEE', terminee: null });
    expect(g.droits.corrigerApresValidation).toBe(true);
    // Correction après validation refusée sur une matière non validée.
    const nonValidee = await post(`${td(mat.MCOM3)}/${jeu.e.E4.inscriptionId}/corriger`, 're', {
      controleContinu: '12',
      version: 1,
      motif: 'Requête fondée',
    });
    expect(nonValidee.body.code).toBe('ETAT_INVALIDE');
  });

  it('session normale du semestre au moins ANONYMAT_LEVE : saisie refusée (409 ETAT_SESSION_INVALIDE)', async () => {
    const s = await db.session.create({
      data: { anneeId: jeu.anneeId, semestre: 1, type: 'NORMALE', etat: 'ANONYMAT_LEVE' },
    });
    const chemin = `${td(mat.MCOM3)}/${jeu.e.E6.inscriptionId}`;
    const r = await put(chemin, 'ose', { controleContinu: '12', version: 0 }).expect(409);
    expect(r.body.code).toBe('ETAT_SESSION_INVALIDE');
    expect((await get(td(mat.MCOM3), 'ose').expect(200)).body.droits.saisir).toBe(false);
    await db.session.update({ where: { id: s.id }, data: { etat: 'SAISIE' } });
    await put(chemin, 'ose', { controleContinu: '12', version: 0 }).expect(200);
  });

  it('quatre yeux (F-18) : validation et correction refusées à l’auteur d’une des notes visées', async () => {
    const m = td(mat.MCOM3);
    // OSE + RE corrige la note de E6 : il est l'auteur de sa version courante.
    await put(`${m}/${jeu.e.E6.inscriptionId}`, 'osere', {
      controleContinu: '12.5',
      version: 1,
      motif: 'Relecture de la fiche',
    }).expect(200);
    const terminee = (await post(`${m}/terminer`, 'ose').expect(200)).body;
    const refus = await post(`${m}/valider`, 'osere', { version: terminee.etat.version }).expect(422);
    expect(refus.body).toMatchObject({ code: 'REGLE_METIER', params: { fonction: 'F-18' } });
    expect(refus.body.message).toContain('quatre yeux');
    expect((await get(m, 're').expect(200)).body.etat.validee).toBeNull();
    expect((await post(`${m}/valider`, 're', { version: terminee.etat.version }).expect(200)).body.etat.statut).toBe(
      'VALIDEE',
    );
    // Correction après validation : refusée à l'auteur de la note corrigée (E6 : osere), permise sur E4 (ose).
    const e6 = `${m}/${jeu.e.E6.inscriptionId}`;
    const corr = { controleContinu: '13', version: 2, motif: 'Requête fondée' };
    await post(`${e6}/corriger`, 'osere', corr).expect(422);
    expect((await post(`${e6}/corriger`, 're', corr).expect(200)).body).toMatchObject({ version: 3, validee: true });
    // RE devient l'auteur de la version courante : il ne la corrige plus lui-même, OSE + RE le peut.
    const corr2 = { controleContinu: '13.5', version: 3, motif: 'Seconde requête fondée' };
    await post(`${e6}/corriger`, 're', corr2).expect(422);
    await post(`${e6}/corriger`, 'osere', corr2).expect(200);
    await post(`${m}/${jeu.e.E4.inscriptionId}/corriger`, 'osere', {
      controleContinu: '14',
      version: 1,
      motif: 'Requête fondée',
    }).expect(200);
  });
});

describe('É-05 import NOTES_TD (F-17, RG-51)', () => {
  const telecharger = (chemin: string, compte: string) =>
    get(chemin, compte)
      .buffer(true)
      .parse((res, cb) => {
        const morceaux: Buffer[] = [];
        res.on('data', (x: Buffer) => morceaux.push(x));
        res.on('end', () => cb(null, Buffer.concat(morceaux)));
      });
  const deposer = (contenu: Buffer, compte = 'ose', matiere = mat.MCOM1) =>
    http()
      .post(api('/imports'))
      .set('Cookie', c[compte]!)
      .field('type', 'NOTES_TD')
      .field('matiere', matiere)
      .attach('fichier', contenu, 'notes-td.xlsx');

  async function fichier(valeurs: Record<string, [number | string | null, number | string | null, number | null]>) {
    const modele = (await telecharger(`/imports/modeles/NOTES_TD?matiere=${mat.MCOM1}`, 'ose').expect(200))
      .body as Buffer;
    const classeur = new ExcelJS.Workbook();
    await classeur.xlsx.load(modele as unknown as ArrayBuffer);
    const feuille = classeur.worksheets[0]!;
    feuille.eachRow((ligne, n) => {
      if (n === 1) return;
      const v = valeurs[String(ligne.getCell(2).value)];
      if (!v) return;
      ligne.getCell(7).value = v[0];
      ligne.getCell(8).value = v[1];
      ligne.getCell(9).value = v[2];
    });
    return { classeur, feuille, contenu: Buffer.from(await classeur.xlsx.writeBuffer()) };
  }

  it('modèle pré-rempli de la matière (colonnes du modèle FSEG)', async () => {
    const { feuille } = await fichier({});
    expect(feuille.getRow(1).values).toEqual(expect.arrayContaining(['MATRICULE', 'NOTE PP/8', 'NOTE CC/12']));
    expect(feuille.rowCount).toBe(4);
    await telecharger('/imports/modeles/NOTES_TD', 'ose').expect(400);
  });

  it('tout ou rien : une ligne rejetée bloque l’import ; corrigé, il écrit une version par étudiant', async () => {
    const { E1, E2, E7 } = jeu.e;
    const mauvais = await fichier({
      [E1.matricule]: [9, 10, null], // PP > 8
      [E2.matricule]: [6, 10, 15], // TD/20 ≠ PP + CC
      [E7.matricule]: ['6,5', 11, null],
    });
    const lot = (await deposer(mauvais.contenu).expect(201)).body;
    expect(lot).toMatchObject({ type: 'NOTES_TD', matiereId: mat.MCOM1, acceptees: 1, rejetees: 2 });
    const motifs = lot.details.flatMap((d: { motifs: string[] }) => d.motifs).join(' ');
    expect(motifs).toContain('supérieur au maximum de 8');
    expect(motifs).toContain('diffère');
    const accepte = lot.details.find((d: { statut: string }) => d.statut === 'ACCEPTEE');
    expect(accepte.apercu.notesTd).toEqual({ presenceParticipation: '6.5', controleContinu: '11', total: '17.50' });
    expect((await post(`/imports/${lot.id}/executer`, 'ose').expect(422)).body.message).toContain('Rien');
    expect(await db.noteTd.count({ where: { matiereId: mat.MCOM1 } })).toBe(0);

    const bon = await fichier({
      [E1.matricule]: [8, 12, 20],
      [E2.matricule]: [6, 10, 16],
      [E7.matricule]: [5, 7, null],
    });
    const lot2 = (await deposer(bon.contenu).expect(201)).body;
    expect(lot2).toMatchObject({ acceptees: 3, rejetees: 0 });
    await post(`/imports/${lot2.id}/executer`, 're').expect(403);
    expect((await post(`/imports/${lot2.id}/executer`, 'ose').expect(200)).body.statut).toBe('VALIDE');
    const g = (await get(td(mat.MCOM1), 'ose').expect(200)).body;
    expect(g.compteurs).toEqual({ etudiants: 3, saisis: 3, manquants: 0 });
    const h = (await get(`${td(mat.MCOM1)}/${E7.inscriptionId}/historique`, 'ose').expect(200)).body;
    expect(h).toEqual([expect.objectContaining({ total: '12.00', importee: true })]);

    // Réimport avec une note différente : différence signalée, nouvelle version motivée par l'import.
    const correction = await fichier({ [E7.matricule]: [5, 8, null] });
    const lot3 = (await deposer(correction.contenu).expect(201)).body;
    const ligne = lot3.details.find((d: { apercu: { matricule: string } }) => d.apercu.matricule === E7.matricule);
    expect(ligne.differences).toEqual([{ champ: 'controleContinu', ancienne: '7.00', nouvelle: '8', appliquee: true }]);
    await post(`/imports/${lot3.id}/executer`, 'ose').expect(200);
    const h2 = (await get(`${td(mat.MCOM1)}/${E7.inscriptionId}/historique`, 'ose').expect(200)).body;
    expect(h2[1]).toMatchObject({ version: 2, total: '13.00' });
    expect(h2[1].motif).toContain('Import');
  });

  it('matricule inconnu rejeté ; matière obligatoire ; profils sans F-17 E refusés', async () => {
    const classeur = new ExcelJS.Workbook();
    const f = classeur.addWorksheet('TD');
    f.addRow(['MATRICULE', 'NOTE PP/8', 'NOTE CC/12']);
    f.addRow([jeu.inconnu, 5, 5]);
    f.addRow([jeu.e.E4.matricule, 5, 5]);
    const contenu = Buffer.from(await classeur.xlsx.writeBuffer());
    const lot = (await deposer(contenu).expect(201)).body;
    expect(lot.rejetees).toBe(2);
    await http()
      .post(api('/imports'))
      .set('Cookie', c.ose!)
      .field('type', 'NOTES_TD')
      .attach('fichier', contenu, 'notes-td.xlsx')
      .expect(400);
    await deposer(contenu, 're').expect(403);
    await deposer(contenu, 'ose', mat.MA1).expect(409); // matière validée
  });
});

// Recette du 28/12/2026 : 6.8-a (« Enregistrer » plusieurs lignes : faux conflit de version) et 6.10-a (fin de
// saisie refusée tant qu'il manque des notes). Matière MLOT, créée ici dans l'UE de MA1 (S1, L1), suivie par E1, E2, E7.
describe('É-09 enregistrement de plusieurs lignes et fin de saisie complète (recette 6.8-a, 6.10-a)', () => {
  let mlot = '';
  const e = (n: 'E1' | 'E2' | 'E7') => jeu.e[n].inscriptionId;

  beforeAll(async () => {
    const ma1 = await db.matiere.findUniqueOrThrow({ where: { id: mat.MA1 } });
    mlot = (await db.matiere.create({ data: { ueId: ma1.ueId, code: 'MLOT', intitule: 'Lot de TD', credits: 2 } })).id;
    const auteur = (await db.utilisateur.findFirstOrThrow({ where: { identifiant: 'td.ose' } })).id;
    for (const n of ['E1', 'E2', 'E7'] as const)
      await db.ligneProgramme.create({
        data: { inscriptionId: e(n), matiereId: mlot, type: 'COURANTE', creeParId: auteur },
      });
  });

  it('6.8-a : des lignes différentes enregistrées en même temps ne se périment pas entre elles', async () => {
    const r = await Promise.all(
      (['E1', 'E2', 'E7'] as const).map((n) =>
        put(`${td(mlot)}/${e(n)}`, 'ose', { presenceParticipation: '5', version: 0 }),
      ),
    );
    expect(r.map((x) => x.status)).toEqual([200, 200, 200]);
    expect(await db.noteTd.count({ where: { matiereId: mlot } })).toBe(3);
    expect((await get(td(mlot), 'ose').expect(200)).body.etat.version).toBe(4); // 1 + une écriture par ligne
  });

  it('6.10-a : « Terminer la saisie » refusé (422) tant qu’une note manque', async () => {
    const r = await post(`${td(mlot)}/terminer`, 'ose').expect(422);
    expect(r.body).toMatchObject({ code: 'REGLE_METIER', params: { manquants: 3 } });
    expect(r.body.message).toContain('3 note(s) de TD manquante(s)');
    expect((await get(td(mlot), 'ose').expect(200)).body.etat.terminee).toBeNull();
  });

  it('PUT …/notes-td : plusieurs lignes en une transaction, tout ou rien, version contrôlée par ligne', async () => {
    const lot = (lignes: object[], compte = 'ose') => put(td(mlot), compte, { lignes });
    // Une ligne périmée (E7 lue en version 0, elle est en version 1) : rien n'est écrit, le matricule est nommé.
    const perime = await lot([
      { inscriptionId: e('E1'), controleContinu: '10', version: 1 },
      { inscriptionId: e('E7'), controleContinu: '10', version: 0 },
    ]).expect(409);
    expect(perime.body).toMatchObject({ code: 'VERSION_PERIMEE', params: { matricule: jeu.e.E7.matricule } });
    expect(perime.body.message).toContain(jeu.e.E7.matricule);
    // Une valeur hors barème : 422 sur le champ, nommant la ligne.
    const borne = await lot([
      { inscriptionId: e('E1'), controleContinu: '10', version: 1 },
      { inscriptionId: e('E2'), controleContinu: '13', version: 1 },
    ]).expect(422);
    expect(borne.body).toMatchObject({ champ: 'controleContinu', params: { matricule: jeu.e.E2.matricule } });
    expect(borne.body.message).toBe(`Étudiant ${jeu.e.E2.matricule} : Maximum 12.`);
    expect(await db.noteTd.count({ where: { matiereId: mlot } })).toBe(3);
    // Profils et requête invalide.
    await lot([{ inscriptionId: e('E1'), controleContinu: '10', version: 1 }], 'ens').expect(403);
    await lot([{ inscriptionId: e('E1'), controleContinu: '10', version: 1 }], 're').expect(403);
    await lot([
      { inscriptionId: e('E1'), controleContinu: '10', version: 1 },
      { inscriptionId: e('E1'), controleContinu: '11', version: 1 },
    ]).expect(400);
    // Les trois lignes complétées en un seul envoi, dont une correction motivée.
    const ok = (
      await lot([
        { inscriptionId: e('E1'), controleContinu: '10', version: 1 },
        { inscriptionId: e('E2'), controleContinu: '11.5', version: 1 },
        {
          inscriptionId: e('E7'),
          presenceParticipation: '6',
          controleContinu: '9',
          version: 1,
          motif: 'Erreur de report',
        },
      ]).expect(200)
    ).body;
    expect(ok.map((l: { total: string; version: number }) => [l.total, l.version])).toEqual([
      ['15.00', 2],
      ['16.50', 2],
      ['15.00', 2],
    ]);
    expect(
      await db.journalAudit.count({
        where: { action: 'NOTE_TD_CORRIGEE', objet: 'NoteTd', motif: 'Erreur de report' },
      }),
    ).toBeGreaterThan(0);
    const terminee = (await post(`${td(mlot)}/terminer`, 'ose').expect(200)).body;
    expect(terminee.compteurs).toEqual({ etudiants: 3, saisis: 3, manquants: 0 });
    // Une écriture par lot rouvre la saisie terminée une seule fois (RG-53).
    await lot([{ inscriptionId: e('E1'), controleContinu: '10.5', version: 2, motif: 'Relecture de la fiche' }]).expect(
      200,
    );
    expect((await get(td(mlot), 'ose').expect(200)).body.etat.terminee).toBeNull();
    expect(await db.journalAudit.count({ where: { action: 'NOTES_TD_ROUVERTES', objetId: mlot } })).toBe(1);
  });
});
