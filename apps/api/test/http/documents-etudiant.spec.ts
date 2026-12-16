// Documents de l'étudiant (F-42 ; É-07, É-17 ; RG-54, RG-55) : reçu d'un paiement, certificat de scolarité et
// relevé de notes, d'un étudiant ou de tout un niveau. Jeu d'essai de l'examen (année propre) ; un semestre calculé
// est posé directement en base (session, exécution, résultats), le calcul lui-même étant testé ailleurs. Le
// travailleur des tâches reste arrêté : chaque document est produit en appelant le service des éditions, et
// l'impression passe par un NavigateurPdf observé (PDF réel si Chromium est installé, factice sinon).
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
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
const stockage = mkdtempSync(join(tmpdir(), 'fseg-documents-'));
const c: Record<string, string> = {};
let dernier = { html: '', pied: '' };
let auteur = '';
const http = () => request(app.getHttpServer());
const post = (compte: string, corps: object) => http().post('/api/v1/editions').set('Cookie', c[compte]!).send(corps);

async function produire(editionId: string): Promise<{ html: string; pied: string }> {
  dernier = { html: '', pied: '' };
  await editions.produire(editionId, async () => undefined);
  return dernier;
}

// Semestre 1 calculé (état CALCULEE) : résultats de E1 (droits soldés) et de E2 (rien payé) en MA1, MCOM et UE1A.
async function semestreCalcule(): Promise<void> {
  const ue = await db.ue.findFirstOrThrow({ where: { formationId: jeu.formationL1, code: 'UE1A' } });
  const matieres = await db.matiere.findMany({ where: { ueId: ue.id }, orderBy: { code: 'asc' } });
  const jeuRegles = await db.jeuRegles.findFirstOrThrow({ where: { anneeId: jeu.anneeId } });
  const session = await db.session.create({
    data: { anneeId: jeu.anneeId, semestre: 1, type: 'NORMALE', etat: 'CALCULEE' },
  });
  const execution = await db.executionCalcul.create({
    data: {
      sessionId: session.id,
      numero: 1,
      reference: `CALC-${jeu.libelle}-S1N-1`,
      jeuReglesId: jeuRegles.id,
      empreinteEntrees: 'e',
      empreinteSorties: 's',
      anomalies: [],
      statistiques: [],
      classement: [],
      admisRattrapage: [],
      acquisACreer: [],
      lanceParId: auteur,
    },
  });
  const commun = { sessionId: session.id, executionId: execution.id };
  for (const e of [jeu.e.E1, jeu.e.E2]) {
    const ins = e.inscriptionId;
    await db.resultat.createMany({
      data: [
        ...matieres.map((m, k) => ({
          ...commun,
          inscriptionId: ins,
          niveau: 'MATIERE' as const,
          referenceId: m.id,
          ueId: ue.id,
          typeLigne: 'COURANTE' as const,
          noteCalculee: k === 0 ? '12.50' : '8.00',
          statut: 'VALIDE' as const,
          acquisition: k === 0 ? ('NOTE' as const) : ('COMPENSATION' as const),
          credits: '3',
          creditsAcquis: '3',
          lettre: k === 0 ? 'B-' : 'D+',
          points: k === 0 ? '2.7' : '1.3',
        })),
        {
          ...commun,
          inscriptionId: ins,
          niveau: 'UE' as const,
          referenceId: ue.id,
          noteCalculee: '10.25',
          statut: 'VALIDE' as const,
          credits: '6',
          creditsAcquis: '6',
          lettre: 'C',
          points: '2',
        },
        {
          ...commun,
          inscriptionId: ins,
          niveau: 'SEMESTRE' as const,
          referenceId: 'S1',
          noteCalculee: '10.25',
          statut: 'VALIDE' as const,
          credits: '6',
          creditsAcquis: '6',
          mgp: '2',
        },
      ],
    });
  }
}

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000', CHEMIN_STOCKAGE: stockage });
  editions = app.get(EditionsService);
  const navigateur = app.get(NavigateurPdf);
  const imprimer = navigateur.imprimer.bind(navigateur);
  navigateur.imprimer = async (html: string, o: OptionsImpression) => {
    dernier = { html, pied: o.pied };
    return AVEC_CHROMIUM ? imprimer(html, o) : Buffer.from('%PDF-1.4 essai');
  };
  for (const [nom, profils] of Object.entries({ gs: ['GS'], re: ['RE'], rf: ['RF'] })) {
    const id = await preparerCompte(db, `doc.${nom}`, { profils });
    auteur ||= id;
    c[nom] = await connecter(app, `doc.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  await semestreCalcule();
}, 120_000);

afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
  rmSync(stockage, { recursive: true, force: true });
});

describe('catalogue (F-42)', () => {
  cas('le relevé de notes est au catalogue du GS ; le reçu et le certificat se demandent depuis É-07', async () => {
    const types = async (compte: string) =>
      (await http().get('/api/v1/editions/catalogue').set('Cookie', c[compte]!).expect(200)).body as {
        type: string;
        groupe: string;
        parametres: { nom: string; obligatoire: boolean }[];
      }[];
    const gs = await types('gs');
    const releve = gs.find((e) => e.type === 'RELEVE_NOTES');
    expect(releve).toMatchObject({ groupe: 'DOCUMENTS_ETUDIANT' });
    expect(releve!.parametres.find((p) => p.nom === 'niveau')).toMatchObject({ obligatoire: true });
    expect(gs.map((e) => e.type)).not.toContain('RECU_PAIEMENT');
    expect(gs.map((e) => e.type)).not.toContain('CERTIFICAT_SCOLARITE');
    expect((await types('re')).map((e) => e.type)).not.toContain('RELEVE_NOTES'); // F-42 L seulement
  });
});

describe('reçu de paiement (É-07)', () => {
  cas('GS : reçu définitif du paiement, avec la situation de l’année ; RE et RF refusés (403)', async () => {
    const p = await db.paiement.findFirstOrThrow({ where: { inscriptionId: jeu.e.E1.inscriptionId } });
    const corps = { type: 'RECU_PAIEMENT', parametres: { paiement: p.id } };
    await post('re', corps).expect(403);
    await post('rf', corps).expect(403);
    const r = await post('gs', corps).expect(202);
    const { html } = await produire(r.body.editionId);
    expect(html).toContain('REÇU DE PAIEMENT');
    expect(html).toContain(jeu.e.E1.matricule);
    expect(html).toContain(p.numeroRecu);
    expect(html).toMatch(/50\s000/u); // montant et total payé
    expect(html).toContain('reste à payer : 0 FCFA');
    expect(html).not.toContain('class="filigrane"'); // toujours définitif
    const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: r.body.editionId } });
    expect(doc.reference).toMatch(/-RC-\d{4}-\d{4}$/);
  });

  cas('paiement annulé : 422 ; paiement inconnu : 404', async () => {
    const p = await db.paiement.findFirstOrThrow({ where: { inscriptionId: jeu.e.E3.inscriptionId } });
    await db.paiement.update({ where: { id: p.id }, data: { statut: 'ANNULE' } });
    const r = await post('gs', { type: 'RECU_PAIEMENT', parametres: { paiement: p.id } }).expect(422);
    expect(r.body.message).toContain('annulé');
    await db.paiement.update({ where: { id: p.id }, data: { statut: 'VALIDE' } });
    await post('gs', {
      type: 'RECU_PAIEMENT',
      parametres: { paiement: '00000000-0000-4000-8000-000000000000' },
    }).expect(404);
  });
});

describe('certificat de scolarité (RG-54)', () => {
  cas('autorisé au semestre 1 : certificat définitif signé par le Doyen', async () => {
    const r = await post('gs', {
      type: 'CERTIFICAT_SCOLARITE',
      parametres: { inscription: jeu.e.E1.inscriptionId },
    }).expect(202);
    const { html } = await produire(r.body.editionId);
    expect(html).toContain('CERTIFICAT DE SCOLARITÉ');
    expect(html).toContain(`${jeu.e.E1.noms} ${jeu.e.E1.prenoms}`);
    expect(html).toContain('est régulièrement inscrit(e)');
    expect(html).toContain(jeu.libelle);
    expect(html).toContain('Le Doyen');
    expect(html).toMatch(/N° [A-Z]+-CS-\d{4}-\d{4}/u);
  });

  cas('non autorisé (rien payé) : 422 expliqué ; matricule bloqué : 422', async () => {
    const r = await post('gs', {
      type: 'CERTIFICAT_SCOLARITE',
      parametres: { inscription: jeu.e.E2.inscriptionId },
    }).expect(422);
    expect(r.body.message).toContain('première tranche');
    await db.etudiant.update({ where: { id: jeu.e.E7.etudiantId }, data: { bloque: true } });
    const b = await post('gs', {
      type: 'CERTIFICAT_SCOLARITE',
      parametres: { inscription: jeu.e.E7.inscriptionId },
    }).expect(422);
    expect(b.body.message).toContain(jeu.e.E7.matricule);
    await db.etudiant.update({ where: { id: jeu.e.E7.etudiantId }, data: { bloque: false } });
  });
});

describe('relevé de notes (RG-55)', () => {
  cas('relevé d’un étudiant aux droits soldés : semestre calculé, provisoire tant que non publié', async () => {
    const r = await post('gs', {
      type: 'RELEVE_NOTES',
      parametres: { inscription: jeu.e.E1.inscriptionId },
    }).expect(202);
    const { html } = await produire(r.body.editionId);
    expect(html).toContain('Relevé de notes');
    expect(html).toContain('TRANSCRIPT OF RECORDS');
    expect(html).toContain(jeu.e.E1.matricule);
    expect(html).toContain('UE1A');
    expect(html).toContain('MA1 Matière MA1');
    expect(html).toContain('12,50');
    expect(html).toContain('Validée (V)');
    expect(html).toContain('Compensée (C)');
    expect(html).toContain('Moyenne de l&#39;UE : 10,25 — Cote C (2,00) — UE validée — 6/6');
    expect(html).toContain('Résultats du semestre pas encore calculés.'); // semestre 2
    expect(html).toContain('class="filigrane"'); // provisoire
    expect(html).toContain('A+'); // grille de notation du jeu de règles
  });

  cas('relevé définitif refusé avant la publication ; droits non soldés : 422 avec le reste dû', async () => {
    await post('gs', {
      type: 'RELEVE_NOTES',
      parametres: { inscription: jeu.e.E1.inscriptionId },
      definitive: true,
    }).expect(422);
    const r = await post('gs', {
      type: 'RELEVE_NOTES',
      parametres: { inscription: jeu.e.E2.inscriptionId },
    }).expect(422);
    expect(r.body.message).toMatch(/50\s000 FCFA/u);
    await post('gs', { type: 'RELEVE_NOTES', parametres: {} }).expect(400);
  });

  cas(
    'impression en masse d’un niveau : une page par étudiant aux droits soldés et aux résultats calculés',
    async () => {
      const r = await post('gs', {
        type: 'RELEVE_NOTES',
        parametres: { annee: jeu.anneeId, niveau: 'L1' },
      }).expect(202);
      const { html } = await produire(r.body.editionId);
      expect(html.match(/class="page-etudiant/g)).toHaveLength(1); // E1 seul : E2 n'a rien payé, les autres sans résultat
      expect(html).toContain(jeu.e.E1.matricule);
      expect(html).not.toContain(jeu.e.E2.matricule);
      const vide = await post('gs', {
        type: 'RELEVE_NOTES',
        parametres: { annee: jeu.anneeId, niveau: 'L3' },
      }).expect(422);
      expect(vide.body.message).toContain('Aucun relevé à imprimer');
    },
  );
});
