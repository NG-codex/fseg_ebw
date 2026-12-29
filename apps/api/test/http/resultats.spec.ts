// Calcul de la session (I2-07, É-13), résultats (I2-08, É-14) et PV des notes par matière (RESULTATS_MATIERE) :
// jeu d'essai propre (année d'examen, UE de 6 crédits à deux matières pour E18 et E19, UE sans TD pour E3), session
// posée en ANONYMAT_LEVE avec ses copies et notes, notes de TD insérées directement (la saisie des TD est I2-03).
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
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const stockage = mkdtempSync(join(tmpdir(), 'fseg-resultats-'));
const c: Record<string, string> = {};
const ids: Record<string, string> = {}; // comptes
const m: Record<string, string> = {}; // matières RM1, RM2, RM3
const u: Record<string, string> = {}; // UE RU1, RU2
const ins: Record<string, string> = {}; // inscriptions A, B, C, D, E
let sessionId = '';
const ep: Record<string, string> = {}; // épreuves par code
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;
const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);

const COMPTES: Record<string, string[]> = {
  re: ['RE'],
  ose: ['OSE'],
  rf: ['RF'],
  gs: ['GS'],
  ens: ['ENS'],
  sj: ['SJ'],
};

async function noteTd(inscription: string, matiere: string, presence: string, cc: string) {
  await db.noteTd.create({
    data: {
      inscriptionId: inscription,
      matiereId: matiere,
      version: 1,
      presenceParticipation: presence,
      controleContinu: cc,
      total: String(Number(presence) + Number(cc)),
      auteurId: ids.re!,
    },
  });
}

let numero = 0;
async function copie(epreuve: string, inscription: string | null, note: string | 'ABSENT' | null) {
  numero += 1;
  const x = await db.copie.create({
    data: {
      epreuveId: epreuve,
      inscriptionId: inscription,
      numeroAnonymat: String(numero).padStart(4, '0'),
      matriculeSaisi: inscription ?? 'INCONNU',
      rattachement: inscription ? 'RATTACHEE' : 'MATRICULE_INCONNU',
      creeParId: ids.ose!,
    },
  });
  if (note !== null)
    await db.noteExamen.create({
      data: {
        copieId: x.id,
        version: 1,
        presence: note === 'ABSENT' ? 'ABSENT' : 'PRESENT',
        note: note === 'ABSENT' ? null : note,
        auteurId: ids.ose!,
      },
    });
}

async function sessionEnAnonymatLeve(type: 'NORMALE' | 'RATTRAPAGE', existante?: string): Promise<string> {
  const s = existante
    ? await db.session.update({ where: { id: existante }, data: { etat: 'ANONYMAT_LEVE' } })
    : await db.session.create({ data: { anneeId: jeu.anneeId, semestre: 1, type, etat: 'ANONYMAT_LEVE' } });
  if (!existante)
    await db.historiqueEtatSession.create({
      data: { sessionId: s.id, etatAvant: null, etat: 'ANONYMAT_LEVE', action: 'CREER', parId: ids.re! },
    });
  return s.id;
}

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  await db.tacheDifferee.updateMany({
    where: { statut: { in: ['EN_ATTENTE', 'EN_COURS'] } },
    data: { statut: 'ANNULEE' },
  });
  app = await demarrerApplicationTest({
    CONNEXIONS_PAR_MINUTE_ET_IP: '10000',
    TACHES_ACTIVES: 'true',
    TACHES_INTERVALLE_MS: '100',
    CHEMIN_STOCKAGE: stockage,
  });
  for (const [nom, profils] of Object.entries(COMPTES)) {
    ids[nom] = await preparerCompte(db, `res.${nom}`, { profils });
    c[nom] = await connecter(app, `res.${nom}`);
  }
  jeu = await creerJeuExamen(db, ids.re!);
  const l1 = jeu.formationL1;
  const ue = async (code: string, credits: string) =>
    (await db.ue.create({ data: { formationId: l1, code, intitule: `UE ${code}`, semestre: 1, credits } })).id;
  u.RU1 = await ue('RU1', '6');
  u.RU2 = await ue('RU2', '3');
  const matiere = async (ueId: string, code: string, credits: string, sansTd = false) =>
    (
      await db.matiere.create({
        data: {
          ueId,
          code,
          intitule: `Matière ${code}`,
          credits,
          ...(sansTd ? { avecTd: false, poidsEe: 100, poidsTd: 0 } : {}),
        },
      })
    ).id;
  m.RM1 = await matiere(u.RU1, 'RM1', '4');
  m.RM2 = await matiere(u.RU1, 'RM2', '2');
  m.RM3 = await matiere(u.RU2, 'RM3', '3', true);
  // Enseignant responsable de RM1, compte ENS (périmètre : ses matières, RG-40).
  const ens = await db.enseignant.upsert({
    where: { utilisateurId: ids.ens! },
    update: {},
    create: { code: `ENS-${Date.now().toString().slice(-8)}`, nom: 'NDONG', prenoms: 'Paul', utilisateurId: ids.ens! },
  });
  await db.affectationEnseignement.create({
    data: {
      matiereId: m.RM1,
      enseignantId: ens.id,
      role: 'RESPONSABLE',
      dateDebut: new Date('2001-10-01'),
      statut: 'VALIDEE',
      creeParId: ids.re!,
    },
  });
  const suffixe = jeu.libelle.slice(3);
  for (const [k, nom] of [
    ['A', 'ALPHA'],
    ['B', 'BETA'],
    ['C', 'GAMMA'],
    ['D', 'DELTA'],
    ['E', 'EPSILON'],
  ] as const) {
    const e = await db.etudiant.create({
      data: {
        matricule: `R${suffixe}${k}`,
        noms: nom,
        prenoms: 'Essai',
        dateNaissance: new Date('2004-01-01'),
        lieuNaissance: 'Ebolowa',
        sexe: 'M',
        nationalite: 'Camerounaise',
        origine: 'IMPORT',
      },
    });
    const i = await db.inscription.create({ data: { etudiantId: e.id, formationId: l1, anneeLibelle: jeu.libelle } });
    ins[k] = i.id;
    for (const code of k === 'E' ? ['RM3'] : ['RM1', 'RM2', 'RM3'])
      await db.ligneProgramme.create({
        data: { inscriptionId: i.id, matiereId: m[code]!, type: 'COURANTE', creeParId: ids.re! },
      });
  }
  sessionId = await sessionEnAnonymatLeve('NORMALE');
  for (const code of ['RM1', 'RM2', 'RM3'])
    ep[code] = (
      await db.epreuve.create({ data: { sessionId, codeMatiere: code, matiereId: m[code]!, anonymatLeve: true } })
    ).id;
  // A : E1 (RM1 11,50) et E2 (RM2 9,00), compensée dans RU1 ; B : absent en RM1, E5 en RM2 (10,66) ;
  // C : E18 (RM1 8,50, RM2 13,00 → UE 10,00) ; D : E19 (RM1 8,50, RM2 11,00 → UE 9,33) ; E : sans copie.
  const notes: [string, string, string | 'ABSENT'][] = [
    ['A', 'RM1', '10'],
    ['A', 'RM2', '9'],
    ['A', 'RM3', '12.25'],
    ['B', 'RM1', 'ABSENT'],
    ['B', 'RM2', '9.33'],
    ['B', 'RM3', '8'],
    ['C', 'RM1', '8.5'],
    ['C', 'RM2', '13'],
    ['C', 'RM3', '15'],
    ['D', 'RM1', '8.5'],
    ['D', 'RM2', '11'],
    ['D', 'RM3', '10'],
  ];
  for (const [k, code, n] of notes) await copie(ep[code]!, ins[k]!, n);
  await copie(ep.RM1!, null, null); // en-tête au matricule inconnu, ignoré par le calcul
  const td: [string, string, string, string][] = [
    ['A', 'RM1', '6', '9'],
    ['A', 'RM2', '4', '5'],
    ['B', 'RM1', '7', '11'],
    ['B', 'RM2', '5.5', '8.25'],
    ['C', 'RM1', '4', '4.5'],
    ['C', 'RM2', '5', '8'],
    ['D', 'RM1', '4', '4.5'],
  ]; // D/RM2 manquante : critère 2
  for (const [k, code, p, cc] of td) await noteTd(ins[k]!, m[code]!, p, cc);
}, 180_000);

afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
  rmSync(stockage, { recursive: true, force: true });
});

type Ligne = { inscriptionId: string; matiereId: string } & Record<string, unknown>;
const ligne = (lignes: Ligne[], k: string, code: string) =>
  lignes.find((l) => l.inscriptionId === ins[k] && l.matiereId === m[code])!;

describe('É-13 calcul de la session (I2-07)', () => {
  it('droits : F-27 E (RE) ; l’opérateur et le responsable de la faculté sont refusés', async () => {
    await post(`/sessions/${sessionId}/calculer`, 'ose').expect(403);
    await post(`/sessions/${sessionId}/calculer`, 'rf').expect(403);
    await get(`/sessions/${sessionId}/suivi`, 'gs').expect(403);
  });

  it('critère 2 : une note manquante → 409 CALCUL_IMPOSSIBLE avec la liste, rien n’est enregistré', async () => {
    const r = await post(`/sessions/${sessionId}/calculer`, 're');
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('CALCUL_IMPOSSIBLE');
    expect(r.body.message).toContain('1');
    expect(r.body.params.notesManquantes).toBe(1);
    expect(r.body.params.anomalies).toEqual([
      expect.objectContaining({
        code: 'NOTE_MANQUANTE',
        bloquante: true,
        inscriptionId: ins.D,
        codeMatiere: 'RM2',
        matricule: expect.stringMatching(/D$/),
      }),
    ]);
    expect(await db.executionCalcul.count({ where: { sessionId } })).toBe(0);
    expect((await db.session.findUniqueOrThrow({ where: { id: sessionId } })).etat).toBe('ANONYMAT_LEVE');
    const s = await get(`/sessions/${sessionId}/suivi`, 'ose').expect(200);
    expect(s.body).toMatchObject({ calcul: null, executions: [], synthese: [], rattrapage: null });
    const rm1 = s.body.completude.epreuves.find((e: { code: string }) => e.code === 'RM1');
    expect(rm1).toMatchObject({ copies: 5, notees: 3, absentes: 1, sansNote: 1, nonRattachees: 1, tdManquants: 0 });
    const rm2 = s.body.completude.epreuves.find((e: { code: string }) => e.code === 'RM2');
    expect(rm2).toMatchObject({ tdManquants: 1 });
    expect(s.body.completude.epreuves.find((e: { code: string }) => e.code === 'RM3').sansCopie).toBe(1);
  });

  it('critères 1 et 3 : calcul enregistré (exécution, empreintes, référence), transition journalisée dans la frise', async () => {
    await noteTd(ins.D!, m.RM2!, '4', '7');
    await post(`/sessions/${sessionId}/calculer`, 're', { version: 99 }).expect(409);
    const r = await post(`/sessions/${sessionId}/calculer`, 're', { version: 1 }).expect(200);
    expect(r.body.etat).toBe('CALCULEE');
    const calcul = r.body.calcul;
    expect(calcul).toMatchObject({ numero: 1, jeuRegles: { numero: 1 }, inscriptions: 5 });
    expect(calcul.reference).toBe(`CALC-${jeu.libelle}-S1N-001`);
    expect(calcul.empreinteEntrees).toMatch(/^[0-9a-f]{64}$/);
    expect(calcul.empreinteSorties).toMatch(/^[0-9a-f]{64}$/);
    expect(calcul.auteur).toBeTruthy();
    const codes = calcul.anomalies.map((a: { code: string }) => a.code);
    expect(codes).toEqual(expect.arrayContaining(['EN_TETE_NON_RATTACHE', 'SANS_COPIE', 'MOYENNE_NON_CALCULEE']));
    expect(calcul.anomalies.every((a: { bloquante: boolean }) => !a.bloquante)).toBe(true);
    expect(calcul.anomalies.find((a: { code: string }) => a.code === 'EN_TETE_NON_RATTACHE')).toMatchObject({
      codeMatiere: 'RM1',
      nombre: 1,
    });
    // Synthèse par matière et rattachement des admis (RG-11) : RM2 n'a aucun admis.
    expect(r.body.synthese.find((x: { code: string }) => x.code === 'RM2')).toMatchObject({
      inscrits: 4,
      valides: 3,
      nonValides: 1,
      absents: 0,
      tauxReussite: '75.00',
    });
    expect(r.body.rattrapage).toEqual({
      etudiants: 3,
      matieres: 2,
      parMatiere: [
        { code: 'RM1', intitule: 'Matière RM1', etudiants: 2 },
        { code: 'RM3', intitule: 'Matière RM3', etudiants: 2 },
      ],
      sessionRattrapageId: null,
    });
    // Critère 3 : historique et frise.
    const s = await get(`/sessions/${sessionId}`, 're').expect(200);
    expect(s.body.historique.at(-1)).toMatchObject({
      etatAvant: 'ANONYMAT_LEVE',
      etat: 'CALCULEE',
      action: 'CALCULER',
    });
    expect(s.body.frise[4]).toMatchObject({ etat: 'CALCULEE', date: expect.any(String), par: expect.any(String) });
    expect(await db.journalAudit.count({ where: { action: 'CALCUL_EXECUTE', objetId: sessionId } })).toBe(1);
    expect(await db.journalAudit.count({ where: { action: 'SESSION_CALCULEE', objetId: sessionId } })).toBe(1);
    expect((await db.jeuRegles.findFirstOrThrow({ where: { anneeId: jeu.anneeId } })).fige).toBe(true);
  });

  it('L14 : un recalcul sans changement crée une nouvelle exécution de mêmes empreintes, l’ancienne est conservée', async () => {
    const avant = (await get(`/sessions/${sessionId}/suivi`, 're').expect(200)).body.calcul;
    const r = await post(`/sessions/${sessionId}/calculer`, 're').expect(200);
    expect(r.body.calcul).toMatchObject({
      numero: 2,
      empreinteEntrees: avant.empreinteEntrees,
      empreinteSorties: avant.empreinteSorties,
    });
    expect(r.body.executions.map((e: { numero: number }) => e.numero)).toEqual([2, 1]);
    expect(await db.resultat.count({ where: { executionId: avant.id } })).toBeGreaterThan(0);
  });
});

describe('É-14 résultats (I2-08)', () => {
  it('par matière : valeurs du moteur (E1, E2, E5, compensation), anonymat, statistiques', async () => {
    const r = await get(`/sessions/${sessionId}/resultats?matiere=${m.RM2}`, 're').expect(200);
    expect(r.body.matieres).toHaveLength(1);
    expect(r.body.matieres[0]).toMatchObject({ code: 'RM2', credits: '2', avecTd: true, ue: { code: 'RU1' } });
    expect(ligne(r.body.lignes, 'A', 'RM2')).toMatchObject({
      noteTd: '9.00',
      noteExamen: '9.00',
      noteCalculee: '9.00',
      noteDeliberee: null,
      statut: 'NON_VALIDE',
      acquisition: 'COMPENSATION',
      creditsAcquis: '2',
      retenue: false,
      numeroAnonymat: expect.stringMatching(/^\d{4}$/),
    });
    expect(ligne(r.body.lignes, 'B', 'RM2')).toMatchObject({
      noteTd: '13.75',
      noteCalculee: '10.66',
      statut: 'VALIDE',
    });
    expect(r.body.statistiques[0]).toMatchObject({ inscrits: 4, presents: 4, valides: 3, tauxReussite: '75.00' });
    const toutes = await get(`/sessions/${sessionId}/resultats?formation=${jeu.formationL1}`, 'gs').expect(200);
    expect(toutes.body.matieres.map((x: { code: string }) => x.code)).toEqual(['RM1', 'RM2', 'RM3']);
    expect(ligne(toutes.body.lignes, 'A', 'RM3')).toMatchObject({ noteTd: null, noteCalculee: '12.25' });
    expect(ligne(toutes.body.lignes, 'A', 'RM1')).toMatchObject({ noteCalculee: '11.50', cote: expect.any(String) });
    expect(ligne(toutes.body.lignes, 'B', 'RM1')).toMatchObject({ statut: 'ABSENT', noteCalculee: null });
    await get(`/sessions/${sessionId}/resultats`, 'ose').expect(403);
  });

  it('critère 3 : l’enseignant ne voit que ses matières', async () => {
    const r = await get(`/sessions/${sessionId}/resultats`, 'ens').expect(200);
    expect(r.body.matieres.map((x: { code: string }) => x.code)).toEqual(['RM1']);
    expect(new Set(r.body.lignes.map((l: Ligne) => l.matiereId))).toEqual(new Set([m.RM1]));
    expect((await get(`/sessions/${sessionId}/resultats?matiere=${m.RM2}`, 'ens')).status).toBe(403);
  });

  it('critère 6 : par UE et semestre, E18 (compensation) et E19 (crédits), rang', async () => {
    await get(`/sessions/${sessionId}/resultats/ue?formation=${jeu.formationL1}`, 'gs').expect(403);
    await get(`/sessions/${sessionId}/resultats/ue`, 'rf').expect(400);
    const r = await get(`/sessions/${sessionId}/resultats/ue?formation=${jeu.formationL1}`, 'rf').expect(200);
    expect(r.body.ues.map((x: { code: string }) => x.code)).toEqual(['RU1', 'RU2', 'UE1A']);
    const de = (k: string) => r.body.lignes.find((l: { inscriptionId: string }) => l.inscriptionId === ins[k]);
    const ru1 = (k: string) => de(k).ues.find((x: { ueId: string }) => x.ueId === u.RU1);
    expect(ru1('C')).toMatchObject({ moyenneCalculee: '10.00', statut: 'VALIDE', creditsAcquis: '6' });
    expect(ru1('C').matieres.find((x: { matiereId: string }) => x.matiereId === m.RM1)).toMatchObject({
      statut: 'NON_VALIDE',
      compensee: true,
    });
    expect(ru1('D')).toMatchObject({ moyenneCalculee: '9.33', statut: 'NON_VALIDE', creditsAcquis: '2' });
    expect(ru1('D').matieres.find((x: { matiereId: string }) => x.matiereId === m.RM2)).toMatchObject({
      acquisition: 'NOTE',
      compensee: false,
    });
    expect(de('C').semestre).toMatchObject({
      credits: '9',
      creditsAcquis: '9',
      statut: 'VALIDE',
      rang: expect.any(Number),
    });
    expect(de('B').semestre.moyenneCalculee).toBeNull();
    expect(r.body.regleNonDefinie).toBe(false);
    expect(r.body.statistiques.length).toBe(2);
    const filtre = await get(`/sessions/${sessionId}/resultats/ue?formation=${jeu.formationL1}&ue=${u.RU2}`, 're');
    expect(filtre.body.ues.map((x: { code: string }) => x.code)).toEqual(['RU2']);
    await get(`/sessions/${sessionId}/resultats/ue?formation=${jeu.formationL3}`, 're').expect(200);
    expect(
      (await get(`/sessions/${sessionId}/resultats/ue?formation=00000000-0000-4000-8000-000000000000`, 're')).status,
    ).toBe(404);
  });

  it('critère 2 : une décision du jury donne une note délibérée distincte, la note calculée reste consultable', async () => {
    const d = await db.decisionJury.create({
      data: {
        sessionId,
        type: 'COLLECTIVE',
        portee: 'MATIERE',
        referenceId: m.RM2!,
        borneInferieure: '8.5',
        borneSuperieure: '10',
        noteAttribuee: '10',
        motif: 'Décision collective de test',
        dateJury: new Date('2002-02-01'),
        ordre: 1,
        saisieParId: ids.re!,
      },
    });
    const avant = (await get(`/sessions/${sessionId}/suivi`, 're').expect(200)).body.calcul.empreinteEntrees;
    const r = await post(`/sessions/${sessionId}/calculer`, 're').expect(200);
    expect(r.body.calcul.empreinteEntrees).not.toBe(avant);
    const l = await get(`/sessions/${sessionId}/resultats?matiere=${m.RM2}`, 're').expect(200);
    expect(ligne(l.body.lignes, 'A', 'RM2')).toMatchObject({
      noteCalculee: '9.00',
      noteDeliberee: '10.00',
      statut: 'VALIDE',
      acquisition: 'DECISION_JURY',
      decision: { id: d.id, dateJury: '2002-02-01T00:00:00.000Z' },
    });
  });
});

async function attendre(tacheId: string): Promise<{ etat: string; erreur?: { code: string } }> {
  for (let i = 0; i < 300; i++) {
    const r = await get(`/taches/${tacheId}`, 're').expect(200);
    if (r.body.etat === 'TERMINEE' || r.body.etat === 'ECHEC') return r.body;
    await new Promise((f) => setTimeout(f, 100));
  }
  throw new Error(`tâche ${tacheId} non terminée`);
}

const binaire = (res: request.Response, fin: (e: Error | null, corps?: Buffer) => void) => {
  const morceaux: Buffer[] = [];
  res.on('data', (x: Buffer) => morceaux.push(x));
  res.on('end', () => fin(null, Buffer.concat(morceaux)));
};

describe('RG-65 mode de calcul de la session (moyenne simple ou pondérée)', () => {
  const motif = 'Décision du responsable des examens';
  it('droits : F-76 E (RE) ; l’opérateur et le responsable de la faculté sont refusés', async () => {
    expect((await get(`/sessions/${sessionId}`, 're').expect(200)).body.modeCalcul).toBe('PONDERE');
    await post(`/sessions/${sessionId}/mode-calcul`, 'ose', { modeCalcul: 'SIMPLE', motif }).expect(403);
    await post(`/sessions/${sessionId}/mode-calcul`, 'rf', { modeCalcul: 'SIMPLE', motif }).expect(403);
  });

  it('changement motivé : recalcul immédiat dans le nouveau mode, journal, puis retour au mode pondéré', async () => {
    await post(`/sessions/${sessionId}/mode-calcul`, 're', { modeCalcul: 'SIMPLE' }).expect(400);
    const inchange = await post(`/sessions/${sessionId}/mode-calcul`, 're', { modeCalcul: 'PONDERE', motif });
    expect([inchange.status, inchange.body.champ]).toEqual([422, 'modeCalcul']);
    const avant = await db.executionCalcul.count({ where: { sessionId } });
    const r = await post(`/sessions/${sessionId}/mode-calcul`, 're', { modeCalcul: 'SIMPLE', motif }).expect(200);
    expect([r.body.modeCalcul, r.body.etat]).toEqual(['SIMPLE', 'CALCULEE']);
    expect(await db.executionCalcul.count({ where: { sessionId } })).toBe(avant + 1);
    // B, RM2 : examen 9,33, TD 13,75 → (9,33 + 13,75) / 2 = 11,54 (pondéré : 10,66).
    const l = await get(`/sessions/${sessionId}/resultats?matiere=${m.RM2}`, 're').expect(200);
    expect(ligne(l.body.lignes, 'B', 'RM2')).toMatchObject({ noteCalculee: '11.54' });
    const journal = await db.journalAudit.findFirstOrThrow({
      where: { action: 'SESSION_MODE_CALCUL_CHANGE', objetId: sessionId },
    });
    expect(journal).toMatchObject({ motif, ancienneValeur: { modeCalcul: 'PONDERE' } });
    await post(`/sessions/${sessionId}/mode-calcul`, 're', { modeCalcul: 'PONDERE', motif }).expect(200);
    const p = await get(`/sessions/${sessionId}/resultats?matiere=${m.RM2}`, 're').expect(200);
    expect(ligne(p.body.lignes, 'B', 'RM2')).toMatchObject({ noteCalculee: '10.66' });
  });
});

describe('RESULTATS_MATIERE : PV des notes par matière (cartouche complet, tranches RG-28)', () => {
  it('catalogue et contrôles de la demande', async () => {
    const cat = await get('/editions/catalogue', 're').expect(200);
    expect(cat.body.find((x: { type: string }) => x.type === 'RESULTATS_MATIERE')).toMatchObject({
      groupe: 'PV',
      fonction: 'F-41',
    });
    const demande = (compte: string, parametres: object, autres: object = {}) =>
      post('/editions', compte, { type: 'RESULTATS_MATIERE', parametres, ...autres });
    await demande('ose', { session: sessionId, matiere: m.RM1 }).expect(403); // F-41 : RE, GS, SJ, RF (23/12/2026)
    expect((await demande('re', { session: sessionId, matiere: m.RM1, ue: u.RU1 })).status).toBe(400);
    expect((await demande('re', { session: sessionId })).status).toBe(400);
    const definitif = await demande('re', { session: sessionId, matiere: m.RM1 }, { definitive: true });
    expect(definitif.status).toBe(422);
    expect(definitif.body.message).toMatch(/définitif/);
    const s2 = await db.matiere.findFirstOrThrow({ where: { code: 'MS2', ue: { formationId: jeu.formationL1 } } });
    expect((await demande('re', { session: sessionId, matiere: s2.id })).status).toBe(422);
    expect((await demande('re', { session: sessionId, ue: '00000000-0000-4000-8000-000000000000' })).status).toBe(404);
  });

  it('RG-63 : PV refusé (409 PV_INCOMPLET) tant que l’anonymat d’une matière n’est pas levé ; tiré par GS, SJ, RF', async () => {
    await db.epreuve.update({ where: { id: ep.RM2! }, data: { anonymatLeve: false } });
    try {
      const refus = await post('/editions', 're', {
        type: 'RESULTATS_MATIERE',
        parametres: { session: sessionId, ue: u.RU1 },
      }).expect(409);
      expect(refus.body.code).toBe('PV_INCOMPLET');
      expect(refus.body.params.manques).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: 'RM2', motif: 'ANONYMAT_NON_LEVE' })]),
      );
      expect(refus.body.params.manques.some((x: { code: string }) => x.code === 'RM1')).toBe(false);
    } finally {
      await db.epreuve.update({ where: { id: ep.RM2! }, data: { anonymatLeve: true } });
    }
    for (const compte of ['gs', 'sj', 'rf'])
      await post('/editions', compte, {
        type: 'RESULTATS_MATIERE',
        parametres: { session: sessionId, matiere: m.RM1 },
        format: 'xlsx',
      }).expect(202);
  });

  it('RG-64 : PV des notes de TD refusé tant que les notes ne sont pas toutes saisies et validées', async () => {
    const demande = (compte: string, parametres: object) =>
      post('/editions', compte, { type: 'PV_NOTES_TD', parametres, format: 'xlsx' });
    const refus = await demande('re', { matiere: m.RM2 }).expect(409);
    expect(refus.body.code).toBe('PV_INCOMPLET');
    expect(refus.body.params.manques).toEqual([
      { code: 'RM2', intitule: 'Matière RM2', motif: 'NOTES_TD_NON_VALIDEES' },
    ]);
    const td = await db.noteTd.findFirstOrThrow({ where: { inscriptionId: ins.D!, matiereId: m.RM2! } });
    await db.noteTd.update({ where: { id: td.id }, data: { total: null } });
    try {
      const manque = await demande('re', { ue: u.RU1 }).expect(409);
      expect(manque.body.params.manques).toEqual(
        expect.arrayContaining([{ code: 'RM2', intitule: 'Matière RM2', motif: 'NOTES_TD_MANQUANTES', n: 1 }]),
      );
    } finally {
      await db.noteTd.update({ where: { id: td.id }, data: { total: '11' } });
    }
    expect((await demande('re', { matiere: m.RM1, ue: u.RU1 })).status).toBe(400);
    await db.saisieTd.upsert({
      where: { matiereId: m.RM1! },
      create: { matiereId: m.RM1!, valideeLe: new Date(), valideeParId: ids.re! },
      update: { valideeLe: new Date(), valideeParId: ids.re! },
    });
    await demande('ose', { matiere: m.RM1 }).expect(403);
    const r = await demande('gs', { matiere: m.RM1 }).expect(202);
    expect(await attendre(r.body.tacheId)).toMatchObject({ etat: 'TERMINEE' });
  });

  it('UE en Excel : un PV par matière, cartouche complet, tableau, répartition par tranches à la fin', async () => {
    const r = await post('/editions', 're', {
      type: 'RESULTATS_MATIERE',
      parametres: { session: sessionId, ue: u.RU1 },
      format: 'xlsx',
    }).expect(202);
    expect((await attendre(r.body.tacheId)).etat).toBe('TERMINEE');
    const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: r.body.editionId } });
    const execution = await db.executionCalcul.findFirstOrThrow({ where: { sessionId }, orderBy: { numero: 'desc' } });
    expect(doc.executionId).toBe(execution.id);
    const f = await http()
      .get(api(`/editions/${r.body.editionId}/fichier`))
      .set('Cookie', c.re!)
      .buffer(true)
      .parse(binaire)
      .expect(200);
    const classeur = new ExcelJS.Workbook();
    await classeur.xlsx.load(f.body as unknown as ArrayBuffer);
    expect(classeur.worksheets.map((w) => w.name)).toEqual(['RM1', 'RM1 tranches', 'RM2', 'RM2 tranches']);
    const lignes: unknown[][] = [];
    classeur.getWorksheet('RM1')!.eachRow((x) => lignes.push((x.values as unknown[]).slice(1)));
    const texte = JSON.stringify(lignes);
    for (const attendu of [
      'PROCÈS VERBAL DES NOTES',
      jeu.libelle,
      'Semestre 1',
      'Normale',
      'Provisoire',
      'Licence',
      'UE de rattachement',
      'RU1 – UE RU1 (6 crédits)',
      'matière 1 sur 2',
      'NDONG Paul',
      'EE 70 % – TD 30 %',
      execution.reference,
      `/ RM1 / SN`,
      'Inscrits : 4',
    ])
      expect(texte).toContain(attendu);
    expect(texte).toContain('ALPHA Essai');
    expect(texte).toContain('"AB"');
    const tranches: unknown[][] = [];
    classeur.getWorksheet('RM1 tranches')!.eachRow((x) => tranches.push((x.values as unknown[]).slice(1)));
    expect(JSON.stringify(tranches)).toContain('[18 – 20]');
  });

  it('É-19 critère 6 : responsable remplacé après l’épreuve, le PV porte celui en cours le jour de l’épreuve', async () => {
    const pv = async () => {
      const r = await post('/editions', 're', {
        type: 'RESULTATS_MATIERE',
        parametres: { session: sessionId, matiere: m.RM1 },
        format: 'xlsx',
      }).expect(202);
      expect((await attendre(r.body.tacheId)).etat).toBe('TERMINEE');
      const f = await http()
        .get(api(`/editions/${r.body.editionId}/fichier`))
        .set('Cookie', c.re!)
        .buffer(true)
        .parse(binaire)
        .expect(200);
      const classeur = new ExcelJS.Workbook();
      await classeur.xlsx.load(f.body as unknown as ArrayBuffer);
      const lignes: unknown[][] = [];
      classeur.getWorksheet('RM1')!.eachRow((x) => lignes.push((x.values as unknown[]).slice(1)));
      return JSON.stringify(lignes);
    };
    const ancienne = await db.affectationEnseignement.findFirstOrThrow({
      where: { matiereId: m.RM1!, role: 'RESPONSABLE', statut: 'VALIDEE' },
    });
    const epreuve = await db.epreuve.findUniqueOrThrow({ where: { id: ep.RM1! } });
    const suivant = await db.enseignant.create({
      data: { code: `ENS-${Date.now().toString().slice(-7)}7`, nom: 'MBALLA', prenoms: 'Jean' },
    });
    // Épreuve composée le 10/12/2001 ; remplacement du responsable au 15/01/2002.
    await db.epreuve.update({ where: { id: epreuve.id }, data: { date: new Date('2001-12-10') } });
    await db.affectationEnseignement.update({
      where: { id: ancienne.id },
      data: { statut: 'CLOTUREE', dateFin: new Date('2002-01-15') },
    });
    const nouvelle = await db.affectationEnseignement.create({
      data: {
        matiereId: m.RM1!,
        enseignantId: suivant.id,
        role: 'RESPONSABLE',
        dateDebut: new Date('2002-01-15'),
        statut: 'VALIDEE',
        creeParId: ids.re!,
      },
    });
    try {
      const avecDate = await pv();
      expect(avecDate).toContain('NDONG Paul');
      expect(avecDate).not.toContain('MBALLA');
      // Sans date d'épreuve : le responsable en cours à la date du calcul (aujourd'hui), le nouveau.
      await db.epreuve.update({ where: { id: epreuve.id }, data: { date: null } });
      expect(await pv()).toContain('MBALLA Jean');
    } finally {
      await db.affectationEnseignement.update({ where: { id: nouvelle.id }, data: { statut: 'ANNULEE' } });
      await db.affectationEnseignement.update({
        where: { id: ancienne.id },
        data: { statut: 'VALIDEE', dateFin: null },
      });
      await db.epreuve.update({ where: { id: epreuve.id }, data: { date: epreuve.date } });
    }
  });

  const decrirePdf = chromiumDisponible() ? it : it.skip;
  if (!chromiumDisponible()) console.warn('Chromium absent : test du PV en PDF réel ignoré.');
  decrirePdf(
    'PDF définitif après publication : %PDF, référence PV',
    async () => {
      await db.session.update({ where: { id: sessionId }, data: { etat: 'PUBLIEE' } });
      const r = await post('/editions', 're', {
        type: 'RESULTATS_MATIERE',
        parametres: { session: sessionId, matiere: m.RM1 },
        definitive: true,
      }).expect(202);
      expect((await attendre(r.body.tacheId)).etat).toBe('TERMINEE');
      const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: r.body.editionId } });
      expect(doc.reference).toMatch(/-PV-\d{4}-\d{4}$/);
      await db.session.update({ where: { id: sessionId }, data: { etat: 'CALCULEE' } });
    },
    60_000,
  );
});

describe('PV_RECAPITULATIF : PV par formation (décision du 23/12/2026)', () => {
  const demande = (compte: string, parametres: object, autres: object = {}) =>
    post('/editions', compte, { type: 'PV_RECAPITULATIF', parametres, ...autres });

  it('catalogue (F-41), droits (OSE 403) et contrôles de la demande (400, 404, 422)', async () => {
    const cat = await get('/editions/catalogue', 're').expect(200);
    const entree = cat.body.find((x: { type: string }) => x.type === 'PV_RECAPITULATIF');
    expect(entree).toMatchObject({
      groupe: 'PV',
      fonction: 'F-41',
      formats: ['pdf', 'xlsx'],
      libelle: 'PV par formation',
    });
    expect(entree.parametres.map((p: { nom: string; obligatoire: boolean }) => [p.nom, p.obligatoire])).toEqual([
      ['annee', false],
      ['session', true],
      ['formation', true],
    ]);
    await demande('ose', { session: sessionId, formation: jeu.formationL1 }).expect(403);
    expect((await demande('re', { session: sessionId })).status).toBe(400);
    const inconnue = '00000000-0000-4000-8000-000000000000';
    expect((await demande('re', { session: sessionId, formation: inconnue })).status).toBe(404);
    const definitif = await demande('re', { session: sessionId, formation: jeu.formationL1 }, { definitive: true });
    expect(definitif.status).toBe(422);
  });

  it('RG-63 : refusé (409 PV_INCOMPLET) tant que l’anonymat d’une matière de la formation n’est pas levé', async () => {
    await db.epreuve.update({ where: { id: ep.RM2! }, data: { anonymatLeve: false } });
    try {
      const refus = await demande('re', { session: sessionId, formation: jeu.formationL1 }).expect(409);
      expect(refus.body.code).toBe('PV_INCOMPLET');
      expect(refus.body.params.manques).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: 'RM2', motif: 'ANONYMAT_NON_LEVE' })]),
      );
    } finally {
      await db.epreuve.update({ where: { id: ep.RM2! }, data: { anonymatLeve: true } });
    }
  });

  it('Excel : une ligne par étudiant, moyennes des UE et du semestre, crédits et décision du moteur', async () => {
    const r = await demande('gs', { session: sessionId, formation: jeu.formationL1 }, { format: 'xlsx' }).expect(202);
    expect((await attendre(r.body.tacheId)).etat).toBe('TERMINEE');
    const execution = await db.executionCalcul.findFirstOrThrow({ where: { sessionId }, orderBy: { numero: 'desc' } });
    const f = await http()
      .get(api(`/editions/${r.body.editionId}/fichier`))
      .set('Cookie', c.gs!)
      .buffer(true)
      .parse(binaire)
      .expect(200);
    const classeur = new ExcelJS.Workbook();
    await classeur.xlsx.load(f.body as unknown as ArrayBuffer);
    const lignes: unknown[][] = [];
    classeur.worksheets[0]!.eachRow((x) => lignes.push((x.values as unknown[]).slice(1)));
    const texte = JSON.stringify(lignes);
    for (const attendu of [
      'PROCÈS VERBAL RÉCAPITULATIF DES RÉSULTATS',
      'Semestre 1',
      'Provisoire',
      'RU1 /20',
      'RU2 /20',
      'Moy. semestre /20',
      'Crédits acquis',
      execution.reference,
      'ALPHA Essai',
    ])
      expect(texte).toContain(attendu);
    // Une ligne par résultat de semestre de la formation produit par le moteur, aucune autre.
    const semestres = await db.resultat.findMany({
      where: {
        executionId: execution.id,
        niveau: 'SEMESTRE',
        referenceId: 'S1',
        inscription: { formationId: jeu.formationL1 },
      },
      include: { inscription: { include: { etudiant: true } } },
    });
    expect(semestres.length).toBeGreaterThan(0);
    for (const s of semestres) expect(texte).toContain(s.inscription.etudiant.matricule);
    const a = semestres.find((s) => s.inscriptionId === ins.A)!;
    const ligneA = lignes.find((l) => l.includes(a.inscription.etudiant.matricule))!;
    const moyenne = a.noteDeliberee ?? a.noteCalculee;
    if (moyenne !== null) expect(ligneA).toContain(Number(moyenne.toString()));
  });

  const decrirePdf = chromiumDisponible() ? it : it.skip;
  decrirePdf(
    'PDF provisoire : le document est produit (paysage, gabarit des PV)',
    async () => {
      const r = await demande('re', { session: sessionId, formation: jeu.formationL1 }).expect(202);
      expect((await attendre(r.body.tacheId)).etat).toBe('TERMINEE');
      const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: r.body.editionId } });
      expect(doc.fichierChemin).toBeTruthy();
    },
    60_000,
  );
});

describe('PV de synthèse (I3-05, W-09) : PV semestriel, PV annuel, PV récapitulatif du cycle', () => {
  const demande = (compte: string, type: string, parametres: object, autres: object = {}) =>
    post('/editions', compte, { type, parametres, ...autres });
  const etat = async () => (await db.session.findUniqueOrThrow({ where: { id: sessionId } })).etat;

  it('catalogue (F-41), paramètres déclarés, droits (OSE 403) et contrôles de la demande (400, 404)', async () => {
    const cat = await get('/editions/catalogue', 're').expect(200);
    const types = cat.body.map((x: { type: string }) => x.type);
    expect(types).toEqual(
      expect.arrayContaining(['PV_SYNTHESE_SEMESTRIELLE', 'PV_SYNTHESE_GENERALE', 'PV_RECAPITULATIF_CYCLE']),
    );
    const parametres = (type: string) =>
      cat.body
        .find((x: { type: string }) => x.type === type)
        .parametres.map((p: { nom: string; obligatoire: boolean }) => [p.nom, p.obligatoire]);
    expect(cat.body.find((x: { type: string }) => x.type === 'PV_SYNTHESE_SEMESTRIELLE')).toMatchObject({
      groupe: 'PV',
      fonction: 'F-41',
      formats: ['pdf', 'xlsx'],
      definitivePermise: true,
      libelle: 'PV semestriel',
    });
    expect(parametres('PV_SYNTHESE_SEMESTRIELLE')).toEqual([
      ['annee', false],
      ['formation', true],
      ['semestre', true],
    ]);
    expect(parametres('PV_SYNTHESE_GENERALE')).toEqual([
      ['annee', false],
      ['formation', true],
    ]);
    expect(parametres('PV_RECAPITULATIF_CYCLE')).toEqual([
      ['annee', false],
      ['formation', true],
    ]);
    await demande('ose', 'PV_SYNTHESE_GENERALE', { formation: jeu.formationL1 }).expect(403);
    await demande('ose', 'PV_RECAPITULATIF_CYCLE', { formation: jeu.formationL3 }).expect(403);
    expect((await demande('re', 'PV_SYNTHESE_SEMESTRIELLE', { formation: jeu.formationL1 })).status).toBe(400);
    const inconnue = '00000000-0000-4000-8000-000000000000';
    expect((await demande('re', 'PV_SYNTHESE_GENERALE', { formation: inconnue })).status).toBe(404);
  });

  it('W-09 : refusés (409 PV_INCOMPLET) tant que les sessions ne sont pas délibérées ; cycle : dernière année (422)', async () => {
    const avant = await etat();
    await db.session.update({ where: { id: sessionId }, data: { etat: 'CALCULEE' } });
    try {
      const s1 = await demande('re', 'PV_SYNTHESE_SEMESTRIELLE', { formation: jeu.formationL1, semestre: 1 }).expect(
        409,
      );
      expect(s1.body.code).toBe('PV_INCOMPLET');
      expect(s1.body.params.manques).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: 'S1', motif: 'SESSION_NON_DELIBEREE' })]),
      );
      const annuel = await demande('rf', 'PV_SYNTHESE_GENERALE', { formation: jeu.formationL1 }).expect(409);
      expect(annuel.body.params.manques).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: 'S2', motif: 'SESSION_ABSENTE' })]),
      );
      const cycle = await demande('re', 'PV_RECAPITULATIF_CYCLE', { formation: jeu.formationL1 });
      expect(cycle.status).toBe(422);
      await demande('re', 'PV_RECAPITULATIF_CYCLE', { formation: jeu.formationL3 }).expect(409);
    } finally {
      await db.session.update({ where: { id: sessionId }, data: { etat: avant } });
    }
  });

  it('PV semestriel délibéré : notes des matières par UE, crédits, moyenne, cote et % des crédits (Excel)', async () => {
    const avant = await etat();
    await db.session.update({ where: { id: sessionId }, data: { etat: 'DELIBEREE' } });
    try {
      const r = await demande(
        'gs',
        'PV_SYNTHESE_SEMESTRIELLE',
        { formation: jeu.formationL1, semestre: 1 },
        { format: 'xlsx' },
      ).expect(202);
      expect((await attendre(r.body.tacheId)).etat).toBe('TERMINEE');
      const f = await http()
        .get(api(`/editions/${r.body.editionId}/fichier`))
        .set('Cookie', c.gs!)
        .buffer(true)
        .parse(binaire)
        .expect(200);
      const classeur = new ExcelJS.Workbook();
      await classeur.xlsx.load(f.body as unknown as ArrayBuffer);
      const lignes: unknown[][] = [];
      classeur.worksheets[0]!.eachRow((x) => lignes.push((x.values as unknown[]).slice(1)));
      const texte = JSON.stringify(lignes);
      for (const attendu of [
        'PROCÈS VERBAL SEMESTRIEL DE SYNTHÈSE DES RÉSULTATS',
        'RU1 - RM1',
        'RU1 - Cred',
        'Semestre - Moy /20',
        'Semestre - Cote',
        'Semestre - % crédits',
        'Effectif :',
      ])
        expect(texte).toContain(attendu);
      const execution = await db.executionCalcul.findFirstOrThrow({
        where: { sessionId },
        orderBy: { numero: 'desc' },
      });
      // Une ligne par résultat de semestre de la formation produit par le moteur, avec sa moyenne.
      const semestres = await db.resultat.findMany({
        where: { executionId: execution.id, niveau: 'SEMESTRE', inscription: { formationId: jeu.formationL1 } },
        include: { inscription: { include: { etudiant: true } } },
      });
      expect(semestres.length).toBeGreaterThan(0);
      for (const x of semestres) expect(texte).toContain(x.inscription.etudiant.matricule);
      const a = semestres.find((x) => x.inscriptionId === ins.A)!;
      const ligneA = lignes.find((l) => l.includes(a.inscription.etudiant.matricule))!;
      const moyenne = a.noteDeliberee ?? a.noteCalculee;
      if (moyenne !== null) expect(ligneA).toContain(Number(moyenne.toString()));
      if (chromiumDisponible()) {
        const p = await demande(
          're',
          'PV_SYNTHESE_SEMESTRIELLE',
          { formation: jeu.formationL1, semestre: 1 },
          {
            definitive: true,
          },
        ).expect(202);
        expect((await attendre(p.body.tacheId)).etat).toBe('TERMINEE');
        const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: p.body.editionId } });
        expect(doc.reference).toMatch(/-PV-\d{4}-\d{4}$/);
        expect(doc.empreinte).toMatch(/^[0-9a-f]{64}$/);
      }
    } finally {
      await db.session.update({ where: { id: sessionId }, data: { etat: avant } });
    }
  }, 120_000);
});

describe('Éditions : périmètre de l’enseignant, liste des paiements, phase livrée', () => {
  const demander = async (compte: string, type: string, parametres: object): Promise<string> =>
    (await post('/editions', compte, { type, parametres, format: 'xlsx' }).expect(202)).body.editionId;
  const lister = async (compte: string): Promise<string[]> =>
    (await get('/editions?limite=50', compte).expect(200)).body.map((e: { id: string }) => e.id);

  it('l’enseignant consulte et télécharge le PV de sa matière ; 403 et absent de la liste pour les autres', async () => {
    const r = await post('/editions', 're', {
      type: 'RESULTATS_MATIERE',
      parametres: { session: sessionId, matiere: m.RM1 },
      format: 'xlsx',
    }).expect(202);
    const pvRm1 = r.body.editionId as string;
    const pvRm2 = await demander('re', 'RESULTATS_MATIERE', { session: sessionId, matiere: m.RM2 });
    const pvRu1 = await demander('re', 'RESULTATS_MATIERE', { session: sessionId, ue: u.RU1 }); // RM1 et RM2
    expect((await attendre(r.body.tacheId)).etat).toBe('TERMINEE');

    await get(`/editions/${pvRm1}`, 'ens').expect(200);
    await http()
      .get(api(`/editions/${pvRm1}/fichier`))
      .set('Cookie', c.ens!)
      .buffer(true)
      .parse(binaire)
      .expect(200);
    for (const id of [pvRm2, pvRu1]) {
      const refus = await get(`/editions/${id}`, 'ens').expect(403);
      expect(refus.body).toMatchObject({
        code: 'DROIT_INSUFFISANT',
        params: { fonction: 'F-41', niveau: 'L', perimetre: 'matieres' },
      });
      await get(`/editions/${id}/fichier`, 'ens').expect(403);
    }
    const visibles = await lister('ens');
    expect(visibles).toContain(pvRm1);
    expect(visibles).not.toContain(pvRm2);
    expect(visibles).not.toContain(pvRu1);
    // Hors périmètre : tous les PV restent lisibles par RE et RF.
    for (const compte of ['re', 'rf']) await get(`/editions/${pvRm2}`, compte).expect(200);
  });

  it('listes d’étudiants : visibles de l’enseignant seulement si chaque formation retenue contient une de ses matières', async () => {
    const l1 = await demander('gs', 'LISTE_ETUDIANTS', { formation: jeu.formationL1 }); // RM1 est en L1
    const l3 = await demander('gs', 'LISTE_ETUDIANTS', { formation: jeu.formationL3 });
    const annee = await demander('gs', 'LISTE_AUTORISES', { semestre: 1, annee: jeu.anneeId }); // L1 et L3
    await get(`/editions/${l1}`, 'ens').expect(200);
    for (const id of [l3, annee]) {
      const refus = await get(`/editions/${id}`, 'ens').expect(403);
      expect(refus.body.params).toMatchObject({ fonction: 'F-43', perimetre: 'matieres' });
    }
    const visibles = await lister('ens');
    expect(visibles).toContain(l1);
    expect(visibles).not.toContain(l3);
    expect(visibles).not.toContain(annee);
    await get(`/editions/${l3}`, 'ose').expect(200); // OSE : F-43 L sans périmètre
  });

  it('liste des paiements : phase 3 refusée à la demande en phase 1 ; un document existant ne se lit qu’au droit F-14 L', async () => {
    const refus = await post('/editions', 'gs', { type: 'LISTE_PAIEMENTS', parametres: {} }).expect(422);
    expect(refus.body).toMatchObject({ code: 'REGLE_METIER', champ: 'type' });
    const cat = await get('/editions/catalogue', 'gs').expect(200);
    expect(cat.body.map((e: { type: string }) => e.type)).not.toContain('LISTE_PAIEMENTS');

    // Document d'une liste des paiements (produit en phase 3), sur une formation du périmètre de l'enseignant.
    const etablissement = await db.etablissement.findFirstOrThrow({ where: { enVigueur: true } });
    const doc = await db.documentEdite.create({
      data: {
        type: 'LISTE_PAIEMENTS',
        parametres: { formation: jeu.formationL1 },
        definitif: false,
        langue: 'FR',
        format: 'XLSX',
        etablissementId: etablissement.id,
        editeParId: ids.gs!,
      },
    });
    for (const compte of ['ose', 'ens']) {
      const r = await get(`/editions/${doc.id}`, compte).expect(403);
      expect(r.body.params).toMatchObject({ fonction: 'F-14', niveau: 'L' });
      await get(`/editions/${doc.id}/fichier`, compte).expect(403);
      expect(await lister(compte)).not.toContain(doc.id);
    }
    for (const compte of ['re', 'rf']) await get(`/editions/${doc.id}`, compte).expect(200);
    expect(await lister('rf')).toContain(doc.id);
  });
});

describe('É-13 publication de la session (RG-30, RG-29, RG-61) : retenues dans la même transaction', () => {
  const MOTIF = 'Publication après calcul';
  const DEMANDE = 'Résultats contrôlés, à publier';
  it('droits : F-40 V (RF) ; le responsable des examens (F-40 E) et l’opérateur sont refusés', async () => {
    await post(`/sessions/${sessionId}/publier`, 're', { motif: MOTIF }).expect(403);
    await post(`/sessions/${sessionId}/publier`, 'ose', { motif: MOTIF }).expect(403);
    const sansMotif = await post(`/sessions/${sessionId}/publier`, 'rf', {});
    expect([sansMotif.status, sansMotif.body.champ]).toEqual([400, 'motif']);
  });

  it('deux étapes (W-07, DA-63) : demande F-40 E, refus F-40 V motivé, publication sans demande refusée', async () => {
    await post(`/sessions/${sessionId}/publication/demande`, 'rf', { motif: DEMANDE }).expect(403);
    await post(`/sessions/${sessionId}/publication/demande`, 'ose', { motif: DEMANDE }).expect(403);
    await post(`/sessions/${sessionId}/publication/refus`, 're', { motif: 'Refus non permis' }).expect(403);
    await get(`/sessions/${sessionId}/publication/apercu`, 'ose').expect(403);
    const sansDemande = await post(`/sessions/${sessionId}/publier`, 'rf', { motif: MOTIF });
    expect([sansDemande.status, sansDemande.body.code]).toEqual([409, 'ETAT_INVALIDE']);
    const refusVide = await post(`/sessions/${sessionId}/publication/refus`, 'rf', { motif: 'Rien à refuser ici' });
    expect([refusVide.status, refusVide.body.code]).toEqual([409, 'ETAT_INVALIDE']);
    const sansMotif = await post(`/sessions/${sessionId}/publication/demande`, 're', {});
    expect([sansMotif.status, sansMotif.body.champ]).toEqual([400, 'motif']);
    const d = await post(`/sessions/${sessionId}/publication/demande`, 're', { motif: DEMANDE }).expect(200);
    expect(d.body.demande).toMatchObject({ statut: 'EN_ATTENTE', motif: DEMANDE, demandeParId: ids.re });
    const double = await post(`/sessions/${sessionId}/publication/demande`, 're', { motif: DEMANDE });
    expect([double.status, double.body.code]).toEqual([409, 'ETAT_INVALIDE']);
    const vue = await get(`/sessions/${sessionId}/publication/apercu`, 'rf').expect(200);
    expect(vue.body.demande.id).toBe(d.body.demande.id);
    // 6.36-b : le responsable de la faculté est averti (notification au droit F-40 V, carte « À faire », repère de
    // la liste des sessions) ; le demandeur ne reçoit pas sa propre notification.
    const lien = `/sessions/${sessionId}`;
    const pourRf = (await get('/notifications', 'rf').expect(200)).body.notifications as {
      type: string;
      lien: string;
    }[];
    expect(pourRf.some((n) => n.type === 'PUBLICATION_DEMANDEE' && n.lien === lien)).toBe(true);
    const pourRe = (await get('/notifications', 're').expect(200)).body.notifications as {
      type: string;
      lien: string;
    }[];
    expect(pourRe.some((n) => n.type === 'PUBLICATION_DEMANDEE' && n.lien === lien)).toBe(false);
    const cartes = (await get(`/tableau-de-bord?annee=${jeu.anneeId}`, 'rf').expect(200)).body.cartes as {
      code: string;
      compteur: number;
    }[];
    expect(cartes.find((c) => c.code === 'PUBLICATIONS_A_DECIDER')?.compteur).toBeGreaterThanOrEqual(1);
    const liste = (await get(`/sessions?annee=${jeu.anneeId}`, 'rf').expect(200)).body as {
      id: string;
      demandePublicationEnAttente: boolean;
    }[];
    expect(liste.find((x) => x.id === sessionId)?.demandePublicationEnAttente).toBe(true);
    const refus = await post(`/sessions/${sessionId}/publication/refus`, 'rf', { motif: 'Retenues à revoir' });
    expect([refus.status, refus.body.demande]).toEqual([200, null]);
    // 6.36-a : le dernier refus (date, auteur, motif) est servi par l'aperçu, et le demandeur est notifié.
    expect(refus.body.dernierRefus).toMatchObject({
      id: d.body.demande.id,
      statut: 'REFUSEE',
      decisionParId: ids.rf,
      decisionParNom: expect.any(String),
      motifDecision: 'Retenues à revoir',
    });
    const notesRe = (await get('/notifications', 're').expect(200)).body.notifications as {
      type: string;
      params: Record<string, string | number>;
    }[];
    expect(notesRe.find((n) => n.type === 'PUBLICATION_REFUSEE')?.params).toMatchObject({ motif: 'Retenues à revoir' });
    const close = await db.demandePublication.findUniqueOrThrow({ where: { id: d.body.demande.id } });
    expect(close).toMatchObject({ statut: 'REFUSEE', decisionParId: ids.rf, motifDecision: 'Retenues à revoir' });
    const journal = await db.journalAudit.findMany({ where: { objetId: close.id } });
    expect(journal.map((j) => j.action)).toEqual(['PUBLICATION_DEMANDEE', 'PUBLICATION_REFUSEE']);
    expect((await db.session.findUniqueOrThrow({ where: { id: sessionId } })).etat).toBe('CALCULEE');
  });

  it('hors état : 409 ETAT_SESSION_INVALIDE, rien n’est créé', async () => {
    await db.session.update({ where: { id: sessionId }, data: { etat: 'ANONYMAT_LEVE' } });
    const r = await post(`/sessions/${sessionId}/publier`, 'rf', { motif: MOTIF });
    expect([r.status, r.body.code]).toEqual([409, 'ETAT_SESSION_INVALIDE']);
    await db.session.update({ where: { id: sessionId }, data: { etat: 'CALCULEE' } });
    expect(await db.retenueResultats.count({ where: { sessionId } })).toBe(0);
  });

  it('publication : retenue NON_PAYE sous le seuil, MORATOIRE sous le montant à atteindre, aucune au-delà', async () => {
    const paiement = (inscriptionId: string, montant: number, recu: string) =>
      db.paiement.create({
        data: {
          inscriptionId,
          tranche: 1,
          montant,
          datePaiement: new Date('2001-10-05'),
          numeroRecu: `PUB-${jeu.libelle}-${recu}`,
          banque: 'Banque essai',
          saisiParId: ids.gs!,
        },
      });
    const moratoire = (inscriptionId: string, montantAAtteindre: number) =>
      db.moratoire.create({
        data: {
          inscriptionId,
          sessionId,
          montantAAtteindre,
          echeance: new Date('2099-12-31'),
          semestres: [1],
          motif: 'Moratoire accordé par le Doyen',
          saisiParId: ids.gs!,
          valideParId: ids.rf!,
          valideLe: new Date(),
        },
      });
    await paiement(ins.A!, 50000, 'A'); // droits annuels soldés : publiés
    await paiement(ins.B!, 30000, 'B');
    await moratoire(ins.B!, 25000); // montant à atteindre atteint : publiés
    await moratoire(ins.C!, 50000); // moratoire non régularisé : retenus (MORATOIRE)
    await paiement(ins.D!, 25000, 'D'); // sous le seuil de publication : retenus (NON_PAYE)
    // Aperçu (F-40 E ou V) : même calcul que la publication, rien n'est écrit.
    const apercu = await get(`/sessions/${sessionId}/publication/apercu`, 're').expect(200);
    expect(apercu.body).toMatchObject({ retenues: { nonPaye: 2, moratoire: 1 }, demande: null });
    expect(await db.retenueResultats.count({ where: { sessionId } })).toBe(0);
    await post(`/sessions/${sessionId}/publication/demande`, 're', {
      motif: 'Demande de publication du semestre',
    }).expect(200);
    const { version } = await db.session.findUniqueOrThrow({ where: { id: sessionId } });
    await post(`/sessions/${sessionId}/publier`, 'rf', { motif: MOTIF, version: version + 7 }).expect(409);
    const r = await post(`/sessions/${sessionId}/publier`, 'rf', { motif: MOTIF, version }).expect(200);
    expect(r.body.etat).toBe('PUBLIEE');
    const retenues = await db.retenueResultats.findMany({ where: { sessionId } });
    const par = new Map(retenues.map((x) => [x.inscriptionId, x]));
    expect(retenues).toHaveLength(3);
    expect(par.has(ins.A!)).toBe(false);
    expect(par.has(ins.B!)).toBe(false);
    expect(par.get(ins.C!)).toMatchObject({ motif: 'MORATOIRE', montantDu: 50000, leveeLe: null });
    expect(par.get(ins.D!)).toMatchObject({ motif: 'NON_PAYE', montantDu: 25000 });
    expect(par.get(ins.E!)).toMatchObject({ motif: 'NON_PAYE', montantDu: 50000 });
    const journal = await db.journalAudit.findMany({ where: { objetId: sessionId }, orderBy: { id: 'asc' } });
    expect(journal.map((j) => j.action)).toEqual(expect.arrayContaining(['SESSION_PUBLIEE', 'RETENUES_CREEES']));
    const historique = await db.historiqueEtatSession.findFirstOrThrow({
      where: { sessionId, etat: 'PUBLIEE' },
    });
    expect(historique).toMatchObject({ etatAvant: 'CALCULEE', action: 'PUBLIER', motif: MOTIF, parId: ids.rf });
    const validee = await db.demandePublication.findFirstOrThrow({ where: { sessionId, statut: 'VALIDEE' } });
    expect(validee).toMatchObject({ demandeParId: ids.re, decisionParId: ids.rf, motifDecision: MOTIF });
    const encore = await post(`/sessions/${sessionId}/publier`, 'rf', { motif: MOTIF });
    expect([encore.status, encore.body.code]).toEqual([409, 'ETAT_SESSION_INVALIDE']);
  });
});

describe('É-25 résultats retenus (RG-30, F-62) : liste, levée manuelle motivée, moratoire expiré (DA-65)', () => {
  // Retenues posées directement (indépendantes du circuit de publication, couvert plus haut).
  const retenue = (inscriptionId: string, montantDu: number) =>
    db.retenueResultats.upsert({
      where: { inscriptionId_sessionId: { inscriptionId, sessionId } },
      create: { inscriptionId, sessionId, motif: 'NON_PAYE', montantDu },
      update: {},
    });

  it('droits : liste F-62 L (GS, RE, SJ, RF), levée F-62 V (RF) ; l’opérateur et la scolarité sont refusés', async () => {
    const r = await retenue(ins.E!, 50000);
    await get(`/retenues?session=${sessionId}`, 'ose').expect(403);
    for (const compte of ['gs', 're', 'sj', 'rf']) await get(`/retenues?session=${sessionId}`, compte).expect(200);
    await post(`/retenues/${r.id}/lever`, 'gs', { motif: 'Essai' }).expect(403);
    await post(`/retenues/${r.id}/lever`, 're', { motif: 'Essai' }).expect(403);
    expect(await db.retenueResultats.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ leveeLe: null });
  });

  it('levée manuelle : motif obligatoire, journal, une seule fois, retenue conservée, filtres par statut', async () => {
    const d = await retenue(ins.D!, 25000);
    const actives = await get(`/retenues?session=${sessionId}&statut=ACTIVE`, 'gs').expect(200);
    expect(actives.body.find((x: { id: string }) => x.id === d.id)).toMatchObject({
      statut: 'ACTIVE',
      motif: 'NON_PAYE',
      montantDu: 25000,
      levee: null,
      session: { id: sessionId },
    });
    const sansMotif = await post(`/retenues/${d.id}/lever`, 'rf', {});
    expect([sansMotif.status, sansMotif.body.champ]).toEqual([400, 'motif']);
    const r = await post(`/retenues/${d.id}/lever`, 'rf', { motif: 'Décision du Doyen' }).expect(200);
    expect(r.body).toMatchObject({ statut: 'LEVEE', levee: 'MANUELLE', motifLevee: 'Décision du Doyen' });
    expect(r.body.leveePar).toBeTruthy();
    const encore = await post(`/retenues/${d.id}/lever`, 'rf', { motif: 'Seconde levée demandée' });
    expect([encore.status, encore.body.code]).toEqual([409, 'ETAT_INVALIDE']);
    const levees = await get(`/retenues?session=${sessionId}&statut=LEVEE`, 'sj').expect(200);
    expect(levees.body.map((x: { id: string }) => x.id)).toContain(d.id);
    const restantes = await get(`/retenues?session=${sessionId}&statut=ACTIVE`, 'sj').expect(200);
    expect(restantes.body.map((x: { id: string }) => x.id)).not.toContain(d.id);
    expect(await db.retenueResultats.findUniqueOrThrow({ where: { id: d.id } })).toMatchObject({
      leveeParId: ids.rf,
      motifLevee: 'Décision du Doyen',
    });
    const journal = await db.journalAudit.findMany({ where: { objetId: d.id, action: 'RETENUE_LEVEE' } });
    expect(journal).toHaveLength(1);
    await post('/retenues/00000000-0000-4000-8000-000000000000/lever', 'rf', { motif: 'Essai de levée' }).expect(404);
  });

  it('DA-65 : un moratoire validé à l’échéance passée est affiché EXPIRE ; sa retenue reste active', async () => {
    const { etudiantId } = await db.inscription.findUniqueOrThrow({ where: { id: ins.E! } });
    const m = await db.moratoire.create({
      data: {
        inscriptionId: ins.E!,
        sessionId,
        montantAAtteindre: 40000,
        echeance: new Date('2001-01-01'),
        semestres: [1],
        motif: 'Moratoire échu',
        saisiParId: ids.gs!,
        valideParId: ids.rf!,
        valideLe: new Date(),
      },
    });
    const tous = await get(`/moratoires?etudiant=${etudiantId}`, 'gs').expect(200);
    expect(tous.body.find((x: { id: string }) => x.id === m.id)).toMatchObject({ statut: 'EXPIRE' });
    const expires = await get(`/moratoires?etudiant=${etudiantId}&statut=EXPIRE`, 'gs').expect(200);
    expect(expires.body.map((x: { id: string }) => x.id)).toContain(m.id);
    const actifs = await get(`/moratoires?etudiant=${etudiantId}&statut=ACTIF`, 'gs').expect(200);
    expect(actifs.body.map((x: { id: string }) => x.id)).not.toContain(m.id);
    const retenues = await get(`/retenues?session=${sessionId}&statut=ACTIVE`, 'gs').expect(200);
    expect(retenues.body.map((x: { inscriptionId: string }) => x.inscriptionId)).toContain(ins.E!);
  });
});

describe('É-13 critère 4 : session de rattrapage, épreuves des seules matières concernées, calcul SR', () => {
  const MOTIF = 'Délibération du jury de rattrapage';
  let sr = '';
  it('création depuis la session normale publiée (F-32 V)', async () => {
    await post(`/sessions/${sessionId}/rattrapage`, 'ose').expect(403);
    const r = await post(`/sessions/${sessionId}/rattrapage`, 're').expect(201);
    sr = r.body.id;
    expect(r.body).toMatchObject({ type: 'RATTRAPAGE', etat: 'OUVERTE', semestre: 1, modeCalcul: 'PONDERE' });
    // RG-65 : plus de changement de mode après la publication ; le rattrapage reprend celui de la session normale.
    const publiee = await post(`/sessions/${sessionId}/mode-calcul`, 're', {
      modeCalcul: 'SIMPLE',
      motif: 'Motif après publication',
    });
    expect([publiee.status, publiee.body.code]).toEqual([409, 'ETAT_SESSION_INVALIDE']);
    const surSr = await post(`/sessions/${sr}/mode-calcul`, 're', {
      modeCalcul: 'SIMPLE',
      motif: 'Motif sur le rattrapage',
    });
    expect([surSr.status, surSr.body.champ]).toEqual([422, 'modeCalcul']);
    const epreuves = await db.epreuve.findMany({ where: { sessionId: sr }, orderBy: { codeMatiere: 'asc' } });
    expect(epreuves.map((e) => e.codeMatiere)).toEqual(['RM1', 'RM3']);
    expect((await post(`/sessions/${sessionId}/rattrapage`, 're')).body.code).toBe('DOUBLON');
    expect((await get(`/sessions/${sessionId}/suivi`, 're').expect(200)).body.rattrapage.sessionRattrapageId).toBe(sr);
    expect((await post(`/sessions/${sr}/rattrapage`, 're')).status).toBe(409);
  });

  it('calcul de la session de rattrapage (E9 : la note SR remplace l’examen, TD conservé, « (R) »)', async () => {
    await sessionEnAnonymatLeve('RATTRAPAGE', sr);
    const e = new Map((await db.epreuve.findMany({ where: { sessionId: sr } })).map((x) => [x.codeMatiere, x.id]));
    await copie(e.get('RM1')!, ins.B!, '11');
    await copie(e.get('RM1')!, ins.D!, '11');
    await copie(e.get('RM3')!, ins.B!, '12');
    const suivi = await get(`/sessions/${sr}/suivi`, 're').expect(200);
    expect(suivi.body.completude.epreuves.find((x: { code: string }) => x.code === 'RM3').sansCopie).toBe(1);
    // RG-58 : en rattrapage, les inscrits attendus sont les admis de la matière (feuille de présence), pas tout
    // le programme ; RM3 a deux admis et une seule copie.
    const coherence = await get(`/sessions/${sr}/coherence`, 're').expect(200);
    expect(
      (
        coherence.body as {
          codeMatiere: string;
          effectifs: { inscrits: number; copies: number; enTetes: number };
          identification: { candidats: number };
        }[]
      ).map((x) => [x.codeMatiere, x.effectifs.inscrits, x.effectifs.copies, x.identification.candidats]),
    ).toEqual([
      ['RM1', 2, 2, 0],
      ['RM3', 2, 1, 1],
    ]);
    const r = await post(`/sessions/${sr}/calculer`, 're').expect(200);
    expect(r.body.calcul.reference).toBe(`CALC-${jeu.libelle}-S1R-001`);
    expect(r.body.rattrapage).toBeNull();
    const l = await get(`/sessions/${sr}/resultats?matiere=${m.RM1}`, 're').expect(200);
    expect(ligne(l.body.lignes, 'B', 'RM1')).toMatchObject({
      noteExamen: '11.00',
      noteTd: '18.00',
      noteCalculee: '13.10',
      mentionRattrapage: '(R)',
      statut: 'VALIDE',
    });
  });

  it('RG-10 : PV provisoire (F-33 E) refusé hors rattrapage et hors état, puis CALCULEE → PV_PROVISOIRE', async () => {
    await post(`/sessions/${sr}/pv-provisoire`, 'sj', { motif: MOTIF }).expect(403);
    await post(`/sessions/${sr}/pv-provisoire`, 'rf', { motif: MOTIF }).expect(403);
    // Session normale : jamais délibérée (RG-10), refus métier quel que soit son état.
    expect((await post(`/sessions/${sessionId}/pv-provisoire`, 're', { motif: MOTIF })).body.code).toBe('REGLE_METIER');
    expect((await post(`/sessions/${sr}/pv-provisoire`, 're', {})).status).toBe(400);
    const r = await post(`/sessions/${sr}/pv-provisoire`, 're', { motif: MOTIF }).expect(200);
    expect(r.body.etat).toBe('PV_PROVISOIRE');
    expect(r.body.historique.at(-1)).toMatchObject({ etat: 'PV_PROVISOIRE', action: 'EDITER_PV_PROVISOIRE' });
    // Rattrapage seulement (deliberation.sessions) : plus de calcul direct, la publication attend la délibération.
    expect((await post(`/sessions/${sr}/publier`, 'rf', { motif: MOTIF })).body.code).toBe('ETAT_SESSION_INVALIDE');
  });

  it('RG-13 : décision collective du jury (F-34 E, SJ) enregistrée puis recalculée par le moteur ; délibération close', async () => {
    const decision = {
      portee: 'MATIERE',
      referenceId: m.RM1,
      borneInferieure: '13',
      borneSuperieure: '14',
      noteAttribuee: '14',
      dateJury: '2002-03-01',
      motif: MOTIF,
    };
    await post(`/sessions/${sr}/decisions`, 're', decision).expect(403);
    await get(`/sessions/${sr}/decisions`, 'ose').expect(403);
    const invalide = await post(`/sessions/${sr}/decisions`, 'sj', { ...decision, borneSuperieure: '12' });
    expect(invalide.status).toBe(400);
    const execAvant = await db.executionCalcul.count({ where: { sessionId: sr } });
    const r = await post(`/sessions/${sr}/decisions`, 'sj', decision).expect(201);
    expect(r.body).toMatchObject([{ type: 'COLLECTIVE', portee: 'MATIERE', noteAttribuee: '14.00', ordre: 1 }]);
    // É-15 : la liste nomme la matière visée et l'auteur de la décision.
    expect(r.body[0].reference).toMatchObject({ code: 'RM1' });
    expect(r.body[0].auteur).toEqual(expect.any(String));
    expect(await db.executionCalcul.count({ where: { sessionId: sr } })).toBe(execAvant + 1);
    const l = await get(`/sessions/${sr}/resultats?matiere=${m.RM1}`, 're').expect(200);
    expect(ligne(l.body.lignes, 'B', 'RM1')).toMatchObject({ noteCalculee: '13.10', noteDeliberee: '14.00' });
    expect((await get(`/sessions/${sr}/decisions`, 're').expect(200)).body).toHaveLength(1);
    await post(`/sessions/${sr}/deliberer`, 're', { motif: MOTIF }).expect(403);
    const d = await post(`/sessions/${sr}/deliberer`, 'sj', { motif: MOTIF }).expect(200);
    expect(d.body.etat).toBe('DELIBEREE');
    expect((await post(`/sessions/${sr}/deliberer`, 'sj', { motif: MOTIF })).status).toBe(409);
  });

  it('RG-13 portées : SEMESTRE sur une formation ; référence vérifiée (422) ; crédits annuels au semestre 2 ; 422 en session normale', async () => {
    const l1 = jeu.formationL1;
    const bande = { borneInferieure: '0', borneSuperieure: '20', noteAttribuee: '10', dateJury: '2002-03-02' };
    const semestre = { ...bande, portee: 'SEMESTRE', referenceId: l1, motif: MOTIF };
    const normale = await post(`/sessions/${sessionId}/decisions`, 'sj', semestre);
    expect([normale.status, normale.body.code]).toEqual([422, 'REGLE_METIER']); // RG-10 : session normale
    await post(`/sessions/${sr}/decisions`, 're', semestre).expect(403);
    // Une matière n'est pas une formation, une formation n'est pas une UE : le moteur ne l'appliquerait à personne.
    for (const corps of [
      { ...semestre, referenceId: m.RM1 },
      { ...semestre, portee: 'UE' },
      { ...semestre, portee: 'NOTE_EXAMEN', referenceId: u.RU1 },
    ]) {
      const r = await post(`/sessions/${sr}/decisions`, 'sj', corps);
      expect([r.status, r.body.code, r.body.champ]).toEqual([422, 'REGLE_METIER', 'referenceId']);
    }
    const credits = await post(`/sessions/${sr}/decisions`, 'sj', {
      portee: 'CREDITS_ANNUELS',
      referenceId: l1,
      creditsInferieur: 45,
      creditsSuperieur: 50,
      creditsAttribues: 60,
      dateJury: '2002-03-02',
      motif: MOTIF,
    });
    expect([credits.status, credits.body.champ]).toEqual([422, 'portee']);
    // Crédits accordés au-delà du total de l'année de la formation (somme des crédits de ses UE) : refusés, rien
    // n'est enregistré (8.0-c). Préparation de test : la session est placée au semestre 2 le temps du contrôle.
    const somme = await db.ue.aggregate({ where: { formationId: l1 }, _sum: { credits: true } });
    const total = Number(somme._sum.credits ?? 0);
    const decisionsAvant = await db.decisionJury.count({ where: { sessionId: sr } });
    await db.session.update({ where: { id: sr }, data: { semestre: 2 } });
    try {
      const trop = await post(`/sessions/${sr}/decisions`, 'sj', {
        portee: 'CREDITS_ANNUELS',
        referenceId: l1,
        creditsInferieur: 0,
        creditsSuperieur: 1,
        creditsAttribues: total + 1,
        dateJury: '2002-03-02',
        motif: MOTIF,
      });
      expect([trop.status, trop.body.code, trop.body.champ]).toEqual([422, 'REGLE_METIER', 'creditsAttribues']);
      expect(trop.body.params).toEqual({ total });
    } finally {
      await db.session.update({ where: { id: sr }, data: { semestre: 1 } });
    }
    expect(await db.decisionJury.count({ where: { sessionId: sr } })).toBe(decisionsAvant);
    const avant = await db.decisionJury.count({ where: { sessionId: sr } });
    const r = await post(`/sessions/${sr}/decisions`, 'sj', semestre).expect(201);
    expect(await db.decisionJury.count({ where: { sessionId: sr } })).toBe(avant + 1);
    const decision = r.body.at(-1);
    expect(decision).toMatchObject({ portee: 'SEMESTRE', referenceId: l1, reference: { code: expect.any(String) } });
    // Appliquée par le moteur aux moyennes de semestre des inscrits de la formation (RG-13).
    const e = await db.executionCalcul.findFirst({ where: { sessionId: sr }, orderBy: { numero: 'desc' } });
    const touches = await db.resultat.findMany({
      where: { executionId: e!.id, niveau: 'SEMESTRE', decisionId: decision.id },
      include: { inscription: true },
    });
    expect(touches.length).toBeGreaterThan(0);
    expect(touches.every((x) => x.inscription.formationId === l1)).toBe(true);
  });

  it('RG-28 : statistiques annuelles des crédits d’une formation (F-30 L) ; aucune fiche au semestre 1', async () => {
    const l1 = jeu.formationL1;
    await get(`/sessions/${sr}/resultats/credits?formation=${l1}`, 'ose').expect(403);
    expect((await get(`/sessions/${sr}/resultats/credits`, 'sj')).status).toBe(400);
    expect((await get(`/sessions/${sr}/resultats/credits?formation=${sr}`, 'sj')).status).toBe(404);
    const s1 = await get(`/sessions/${sr}/resultats/credits?formation=${l1}`, 'sj').expect(200);
    expect(s1.body).toMatchObject({
      formation: { id: l1 },
      statistique: null,
      execution: { numero: expect.any(Number) },
    });
    // Semestre 2 : la fiche de la formation, telle que le moteur l'a rangée avec la dernière exécution.
    const s2 = await db.session.create({
      data: { anneeId: jeu.anneeId, semestre: 2, type: 'NORMALE', etat: 'CALCULEE' },
    });
    const vide = await get(`/sessions/${s2.id}/resultats/credits?formation=${l1}`, 're').expect(200);
    expect([vide.body.execution, vide.body.statistique]).toEqual([null, null]);
    const modele = await db.executionCalcul.findFirstOrThrow({ where: { sessionId: sr } });
    const tranche = (min: string, max: string, effectif: number) => ({
      min,
      max,
      maxInclus: min === max,
      effectif,
      pourcentage: effectif ? '50.00' : '0.00',
      effectifCumule: effectif,
      pourcentageCumule: effectif ? '50.00' : '0.00',
    });
    const fiche = (referenceId: string, valides: number) => ({
      niveau: 'CREDITS_ANNUELS',
      referenceId,
      inscrits: 2,
      presents: 2,
      valides,
      tranches: [tranche('60', '60', valides), tranche('45', '50', 2 - valides)],
    });
    await db.executionCalcul.create({
      data: {
        sessionId: s2.id,
        numero: 1,
        reference: `CALC-${jeu.libelle}-S2N-001`,
        jeuReglesId: modele.jeuReglesId,
        empreinteEntrees: 'e',
        empreinteSorties: 's',
        anomalies: [],
        statistiques: [fiche(jeu.formationL3, 2), fiche(l1, 1)],
        classement: [],
        admisRattrapage: [],
        acquisACreer: [],
        lanceParId: ids.re!,
      },
    });
    const r = await get(`/sessions/${s2.id}/resultats/credits?formation=${l1}`, 'rf').expect(200);
    expect(r.body.statistique).toMatchObject({ referenceId: l1, inscrits: 2, valides: 1, tauxReussite: '50.00' });
    expect(r.body.statistique.tranches).toHaveLength(2);
    expect(r.body.execution.reference).toBe(`CALC-${jeu.libelle}-S2N-001`);
  });
});
