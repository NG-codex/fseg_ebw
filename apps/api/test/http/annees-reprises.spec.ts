// Années reprises de l'ancienne application (RG-26, RG-38, RG-44 ; rapport de test 9.4-a et 8.2-d) : une L3 dont la
// L1 et la L2 viennent de l'import des acquis historiques. Validés par RE, ils comptent pour le PV récapitulatif du
// cycle et pour le jury de diplomation (crédits, total, pourcentage, moyenne) ; en attente de validation, ils sont
// traités comme manquants et l'étudiant est signalé. Tronc commun L1-L2 en filière SEG sous une L3 d'une autre
// filière : les crédits requis du cycle sont trouvés quand même.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import type { DocumentListe } from '../../src/editions/gabarits.js';
import { PvSyntheseService } from '../../src/editions/pv-synthese.service.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
let auteur = '';
let sessionS2 = '';
const c: Record<string, string> = {};
const annees: Record<'A1' | 'A2', string> = { A1: '', A2: '' };
const http = () => request(app.getHttpServer());
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(`/api/v1${chemin}`).set('Cookie', c[compte]!).send(corps);

async function ue(formationId: string, code: string, semestre: number, credits: string) {
  await db.ue.create({ data: { formationId, code, intitule: `UE ${code}`, semestre, credits } });
}

async function acquisRepris(
  etudiantId: string,
  annee: string,
  code: string,
  note: string,
  credits: string,
  valide: boolean,
) {
  await db.acquis.create({
    data: {
      etudiantId,
      niveau: 'UE',
      code,
      anneeLibelle: annee,
      noteFinale: note,
      creditsAcquis: credits,
      origine: 'HISTORIQUE',
      referencePv: `PV-${annee}`,
      creeParId: auteur,
      ...(valide ? { valideParId: auteur } : {}),
    },
  });
}

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  for (const nom of ['re', 'gs']) {
    const id = await preparerCompte(db, `ar.${nom}`, { profils: [nom.toUpperCase()] });
    auteur ||= id;
    c[nom] = await connecter(app, `ar.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  // L3 (filière GES, spécialité CCA) : 6 crédits au S1 (UE3A) et 6 au S2.
  await ue(jeu.formationL3, 'UE3B', 2, '6');
  const seg = (await db.filiere.findUniqueOrThrow({ where: { code: 'SEG' } })).id;
  const niveau = async (code: string) => (await db.niveau.findUniqueOrThrow({ where: { code } })).id;
  // Années antérieures à l'application : L1 SEG (9 crédits) puis L2 SEG (6 crédits), sans session ni calcul.
  const formations: Record<'A1' | 'A2', string> = { A1: '', A2: '' };
  for (const [cle, debut, code] of [
    ['A1', 1999, 'L1'],
    ['A2', 2000, 'L2'],
  ] as const) {
    annees[cle] = `${jeu.libelle}-${cle}`;
    const a = await db.anneeAcademique.create({
      data: {
        libelle: annees[cle],
        dateDebut: new Date(`${debut}-10-01`),
        dateFin: new Date(`${debut + 1}-09-30`),
        statut: 'CLOTUREE',
      },
    });
    formations[cle] = (
      await db.formation.create({ data: { anneeId: a.id, niveauId: await niveau(code), filiereId: seg } })
    ).id;
  }
  await ue(formations.A1, 'H1A', 1, '6');
  await ue(formations.A1, 'H1B', 2, '3');
  await ue(formations.A2, 'H2A', 1, '6');
  for (const e of [jeu.e.E4, jeu.e.E6]) {
    for (const cle of ['A1', 'A2'] as const)
      await db.inscription.create({
        data: { etudiantId: e.etudiantId, formationId: formations[cle], anneeLibelle: annees[cle] },
      });
    // L1 reprise et validée : (6 × 12 + 3 × 15) / 9 = 13,00.
    await acquisRepris(e.etudiantId, annees.A1, 'H1A', '12', '6', true);
    await acquisRepris(e.etudiantId, annees.A1, 'H1B', '15', '3', true);
  }
  // L2 reprise : validée pour E4 (11,00), en attente de validation pour E6.
  await acquisRepris(jeu.e.E4.etudiantId, annees.A2, 'H2A', '11', '6', true);
  await acquisRepris(jeu.e.E6.etudiantId, annees.A2, 'H2A', '11', '6', false);

  // Année de la L3 : deux sessions publiées, calculées ; 6 crédits sur 6 à chaque semestre (14 puis 12).
  const regles = await db.jeuRegles.findFirstOrThrow({ where: { anneeId: jeu.anneeId } });
  for (const n of [1, 2] as const) {
    const s = await db.session.create({
      data: { anneeId: jeu.anneeId, semestre: n, type: 'NORMALE', etat: 'PUBLIEE' },
    });
    const x = await db.executionCalcul.create({
      data: {
        sessionId: s.id,
        numero: 1,
        reference: `CALC-AR-${s.id.slice(0, 8)}`,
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
    for (const e of [jeu.e.E4, jeu.e.E6])
      await db.resultat.create({
        data: {
          executionId: x.id,
          sessionId: s.id,
          inscriptionId: e.inscriptionId,
          niveau: 'SEMESTRE',
          referenceId: `S${n}`,
          credits: '6',
          creditsAcquis: '6',
          noteCalculee: n === 1 ? '14' : '12',
          statut: 'VALIDE',
        },
      });
    if (n === 2) sessionS2 = s.id;
  }
}, 180_000);

afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

describe('RG-38 PV récapitulatif du cycle : années reprises', () => {
  let doc: DocumentListe;
  const ligne = (matricule: string) => doc.sections[0]!.lignes.find((l) => l[1] === matricule)!;

  beforeAll(async () => {
    doc = await app.get(PvSyntheseService).construire('PV_RECAPITULATIF_CYCLE', { formation: jeu.formationL3 }, 'FR', {
      maintenant: new Date(),
      definitif: false,
    });
  });

  it('RG-38 crédits requis du cycle trouvés malgré le tronc commun SEG : 9 (L1) + 6 (L2) + 12 (L3)', () => {
    const cartouche = doc.sections[0]!.cartoucheLigne!;
    expect(cartouche.find((x) => x.valeur === '27')).toBeDefined();
  });

  it('RG-26 L1 et L2 reprises et validées : moyenne, crédits et année de chaque année, total, %, moyenne du cycle', () => {
    expect(ligne(jeu.e.E4.matricule).slice(3)).toEqual([
      13,
      9,
      annees.A1,
      11,
      6,
      annees.A2,
      13,
      12,
      jeu.libelle,
      27,
      '100,0',
      12.56, // (9 × 13 + 6 × 11 + 12 × 13) / 27
      expect.any(String),
      expect.any(String),
      expect.any(String),
    ]);
    expect(doc.sections[0]!.legende).toEqual(
      expect.arrayContaining([expect.stringContaining('acquis repris validés par le responsable des examens')]),
    );
  });

  it('RG-26 L2 reprise non validée : traitée comme manquante (—), pas de moyenne du cycle, étudiant signalé', () => {
    const l = ligne(jeu.e.E6.matricule);
    expect(l.slice(3, 12)).toEqual([13, 9, annees.A1, null, null, '—', 13, 12, jeu.libelle]);
    expect(l[12]).toBe(21);
    expect(l[13]).toBe('77,8');
    expect(l[14]).toBeNull();
    const signale = `Acquis repris non validés par le responsable des examens, non comptés : ${jeu.e.E6.matricule}`;
    expect(doc.sections[0]!.imprimes).toContain(signale);
    expect(doc.sections[0]!.resume).toContain(signale);
  });
});

describe('RG-44 jury de diplomation : années reprises', () => {
  it('RG-26 liste initiale : L3 dont la L1 et la L2 reprises sont validées admis ; acquis en attente signalés', async () => {
    const jury = await post('/jurys', 're', {
      portee: 'CYCLE',
      formationIds: [jeu.formationL3],
      sessionId: sessionS2,
      dateJury: '2026-09-17',
      dateSessionExamen: '2026-07-31',
      intitule: 'Licence CCA',
      presidentNom: 'Pr NOM Prénom',
    }).expect(201);
    const r = await post(`/jurys/${jury.body.id}/listes`, 're', { nature: 'INITIALE' }).expect(201);
    expect(
      r.body.lignes.map((l: { rang: number; matricule: string; pourcentage: string; moyenne: string }) => [
        l.rang,
        l.matricule,
        l.pourcentage,
        l.moyenne,
      ]),
    ).toEqual([[1, jeu.e.E4.matricule, '100.00', '12.56']]);
    expect(r.body.acquisEnAttente).toEqual([jeu.e.E6.matricule]);
  });
});
