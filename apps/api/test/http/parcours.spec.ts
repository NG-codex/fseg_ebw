// Parcours et programme (É-22, I1-12) : dispenses par les acquis (RG-19, RG-20 ; exemples E13 et E14), dettes
// saisies à la main (RG-22), retrait et dispense motivés, validation et réouverture, acquis historiques (F-59).
// Jeu d'essai isolé : une année propre (examens-fixture.ts), close en fin de suite.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { Acquis, ListeParcours, Programme } from '@fseg/contrats';
import { echapper } from '../../src/editions/gabarits.js';
import { chromiumDisponible, NavigateurPdf, type OptionsImpression } from '../../src/editions/navigateur.js';
import type { Prisma, PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const c: Record<string, string> = {};
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;
const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);
let conditionnel = ''; // inscription en L3 avec dettes de L1
let html = ''; // dernier document imprimé (liste des parcours)
const AVEC_CHROMIUM = chromiumDisponible();

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  const navigateur = app.get(NavigateurPdf);
  const imprimer = navigateur.imprimer.bind(navigateur);
  navigateur.imprimer = async (h: string, o: OptionsImpression) => {
    html = h;
    return AVEC_CHROMIUM ? imprimer(h, o) : Buffer.from('%PDF-1.4 essai');
  };
  let auteur = '';
  for (const [nom, profils] of Object.entries({ gs: ['GS'], re: ['RE'], rf: ['RF'], osn: ['OSN'] })) {
    const id = await preparerCompte(db, `pc.${nom}`, { profils });
    auteur ||= id;
    c[nom] = await connecter(app, `pc.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  const e = await db.etudiant.create({
    data: {
      matricule: `${jeu.inconnu}PC`,
      noms: 'CONDITIONNEL',
      prenoms: 'Essai',
      dateNaissance: new Date('2003-01-01'),
      lieuNaissance: 'Ebolowa',
      sexe: 'M',
      nationalite: 'Camerounaise',
      origine: 'IMPORT',
    },
  });
  conditionnel = (
    await db.inscription.create({
      data: {
        etudiantId: e.id,
        formationId: jeu.formationL3,
        anneeLibelle: jeu.libelle,
        statut: 'PASSAGE_CONDITIONNEL',
      },
    })
  ).id;
}, 120_000);
afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

// Change un paramètre du jeu de règles de l'année d'essai (jeu validé, en vigueur).
async function regles(modifier: (p: Record<string, Record<string, unknown>>) => void): Promise<void> {
  const j = await db.jeuRegles.findFirstOrThrow({ where: { anneeId: jeu.anneeId } });
  const p = structuredClone(j.parametres) as Record<string, Record<string, unknown>>;
  modifier(p);
  await db.jeuRegles.update({ where: { id: j.id }, data: { parametres: p as Prisma.InputJsonValue } });
}

const ligne = (p: Programme, code: string) => p.lignes.find((l) => l.code === code)!;
const matiere = async (code: string, formationId: string) =>
  (await db.matiere.findFirstOrThrow({ where: { code, ue: { formationId } } })).id;

describe('F-59 acquis historiques', () => {
  let acquisId = '';
  it('GS saisit (référence du PV obligatoire), RE valide, RF lit ; doublon refusé', async () => {
    const etudiant = `/etudiants/${jeu.e.E3.etudiantId}/acquis`;
    await post(etudiant, 'gs', { niveau: 'MATIERE', code: 'MA1', anneeLibelle: '2000-2001' }).expect(400);
    await post(etudiant, 're', {
      niveau: 'MATIERE',
      code: 'MA1',
      anneeLibelle: '2000-2001',
      referencePv: 'PV-1',
    }).expect(403);
    const r = await post(etudiant, 'gs', {
      niveau: 'MATIERE',
      code: 'ma1',
      anneeLibelle: '2000-2001',
      noteFinale: '12',
      referencePv: 'PV-2001-L1',
    }).expect(201);
    acquisId = r.body.id;
    expect(r.body).toMatchObject({ code: 'MA1', origine: 'HISTORIQUE', valide: false, noteFinale: '12.00' });
    expect(
      (
        await post(etudiant, 'gs', {
          niveau: 'MATIERE',
          code: 'MA1',
          anneeLibelle: '2000-2001',
          referencePv: 'X',
        }).expect(409)
      ).body.code,
    ).toBe('DOUBLON');
    await post(`/acquis/${acquisId}/valider`, 'gs').expect(403);
    expect((await post(`/acquis/${acquisId}/valider`, 're').expect(200)).body).toMatchObject({ valide: true });
    await post(`/acquis/${acquisId}/valider`, 're').expect(409);
    const liste = (await get(etudiant, 'rf').expect(200)).body as Acquis[];
    expect(liste.map((a) => a.code)).toEqual(['MA1']);
    await get(etudiant, 'osn').expect(403);
    await get('/etudiants/00000000-0000-4000-8000-000000000000/acquis', 'gs').expect(404);
  });

  it('RG-19 / RG-20 (E13) : redoublant, UE_ET_MATIERE → MA1 dispensée, les autres en REPRISE', async () => {
    const p = (await post(`/inscriptions/${jeu.e.E3.inscriptionId}/programme/generer`, 'gs').expect(200))
      .body as Programme;
    expect(ligne(p, 'MA1')).toMatchObject({
      type: 'COURANTE',
      dispensee: true,
      acquis: { id: acquisId, annee: '2000-2001' },
    });
    expect(ligne(p, 'MCOM')).toMatchObject({ type: 'REPRISE', dispensee: false, acquis: null });
    expect(ligne(p, 'MS2').type).toBe('REPRISE');
    expect(p).toMatchObject({ validationRequise: true, utilisable: false, niveau: 'L1' });
    expect(p.redoublements).toEqual({ nombre: 0, maximum: null, depassement: false });
  });

  it('critère 2 (E14) : conserveAcquis = UE puis régénération → MA1 reprise ; un acquis d’UE dispense toute l’UE', async () => {
    await regles((p) => (p.redoublement!.conserveAcquis = 'UE'));
    let p = (await post(`/inscriptions/${jeu.e.E3.inscriptionId}/programme/generer`, 'gs').expect(200))
      .body as Programme;
    expect(ligne(p, 'MA1')).toMatchObject({ type: 'REPRISE', dispensee: false });
    const ue = await post(`/etudiants/${jeu.e.E3.etudiantId}/acquis`, 'gs', {
      niveau: 'UE',
      code: 'UE1A',
      anneeLibelle: '2000-2001',
      referencePv: 'PV-2001-L1',
    }).expect(201);
    await post(`/acquis/${ue.body.id}/valider`, 're').expect(200);
    p = (await post(`/inscriptions/${jeu.e.E3.inscriptionId}/programme/generer`, 'gs').expect(200)).body as Programme;
    expect([ligne(p, 'MA1').dispensee, ligne(p, 'MCOM').dispensee, ligne(p, 'MS2').dispensee]).toEqual([
      true,
      true,
      false,
    ]);
    // Annulation motivée de l'acquis d'UE, puis retour à UE_ET_MATIERE.
    await post(`/acquis/${ue.body.id}/annuler`, 're', { motif: 'court' }).expect(400);
    expect(
      (await post(`/acquis/${ue.body.id}/annuler`, 're', { motif: 'Saisie erronée du PV' }).expect(200)).body.annule,
    ).toBe(true);
    await post(`/acquis/${ue.body.id}/annuler`, 're', { motif: 'Saisie erronée du PV' }).expect(409);
    await regles((p) => (p.redoublement!.conserveAcquis = 'UE_ET_MATIERE'));
    p = (await post(`/inscriptions/${jeu.e.E3.inscriptionId}/programme/generer`, 'gs').expect(200)).body as Programme;
    expect([ligne(p, 'MA1').dispensee, ligne(p, 'MCOM').dispensee]).toEqual([true, false]);
  });
});

describe('RG-22 dettes, retrait, validation et réouverture', () => {
  it('dette d’un niveau inférieur : PASSAGE_CONDITIONNEL seulement, niveau inférieur, non acquise, pas de doublon', async () => {
    const ma1 = await matiere('MA1', jeu.formationL1);
    const mb3 = await matiere('MB3', jeu.formationL3);
    const dette = { matiereId: ma1, motif: 'Dette fixée par le jury', referencePv: 'PV-JURY-L1' };
    await post(`/inscriptions/${conditionnel}/programme/generer`, 'gs').expect(200);
    await post(`/inscriptions/${conditionnel}/programme/lignes`, 're', dette).expect(403);
    await post(`/inscriptions/${conditionnel}/programme/lignes`, 'gs', { ...dette, referencePv: '' }).expect(400);
    const p = (await post(`/inscriptions/${conditionnel}/programme/lignes`, 'gs', dette).expect(201)).body as Programme;
    expect(ligne(p, 'MA1')).toMatchObject({ type: 'DETTE', niveau: 'L1', referencePv: 'PV-JURY-L1' });
    expect(p.lignes[0]!.niveau).toBe('L3'); // niveau d'inscription d'abord
    expect((await post(`/inscriptions/${conditionnel}/programme/lignes`, 'gs', dette).expect(409)).body.code).toBe(
      'DOUBLON',
    );
    const niveau = await post(`/inscriptions/${conditionnel}/programme/lignes`, 'gs', {
      ...dette,
      matiereId: mb3,
    }).expect(422);
    expect(niveau.body.champ).toBe('matiereId');
    await post(`/inscriptions/${jeu.e.E1.inscriptionId}/programme/lignes`, 'gs', dette).expect(422);
    // Matière déjà acquise par l'étudiant : refusée (RG-20).
    const i = await db.inscription.findUniqueOrThrow({ where: { id: conditionnel } });
    await db.acquis.create({
      data: {
        etudiantId: i.etudiantId,
        niveau: 'MATIERE',
        code: 'MCOM',
        anneeLibelle: '2000-2001',
        origine: 'CALCUL',
        creeParId: 'test',
      },
    });
    const mcom = await matiere('MCOM', jeu.formationL1);
    const acquise = await post(`/inscriptions/${conditionnel}/programme/lignes`, 'gs', {
      ...dette,
      matiereId: mcom,
    }).expect(422);
    expect(acquise.body.code).toBe('MATIERE_ACQUISE');
  });

  it('limite dettes.maxUe (RG-22) ; retrait motivé d’une ligne', async () => {
    await regles((p) => (p.dettes!.maxUe = 1));
    const ms2 = await matiere('MS2', jeu.formationL1);
    const r = await post(`/inscriptions/${conditionnel}/programme/lignes`, 'gs', {
      matiereId: ms2,
      motif: 'Dette fixée par le jury',
      referencePv: 'PV-JURY-L1',
    }).expect(422);
    expect(r.body.message).toContain('1');
    await regles((p) => (p.dettes!.maxUe = null));
    const p = (await get(`/inscriptions/${conditionnel}/programme`, 'gs').expect(200)).body as Programme;
    const mb3 = ligne(p, 'MB3');
    await post(`/lignes-programme/${mb3.id}/retirer`, 'gs', { motif: 'court', mode: 'ANNULER' }).expect(400);
    const retire = (
      await post(`/lignes-programme/${mb3.id}/retirer`, 'gs', {
        motif: 'Matière suivie ailleurs',
        mode: 'ANNULER',
      }).expect(200)
    ).body as Programme;
    expect(ligne(retire, 'MB3')).toMatchObject({ annulee: true, motif: 'Matière suivie ailleurs' });
    await post(`/lignes-programme/${mb3.id}/retirer`, 'gs', {
      motif: 'Matière suivie ailleurs',
      mode: 'ANNULER',
    }).expect(409);
    const mcom = ligne(p, 'MCOM');
    const dispense = (
      await post(`/lignes-programme/${mcom.id}/retirer`, 'gs', {
        motif: 'Dispense accordée par le Doyen',
        mode: 'DISPENSER',
      }).expect(200)
    ).body as Programme;
    expect(ligne(dispense, 'MCOM').dispensee).toBe(true);
    // La ligne retirée à la main n'est pas recalculée par une nouvelle génération.
    const regen = (await post(`/inscriptions/${conditionnel}/programme/generer`, 'gs').expect(200)).body as Programme;
    expect(ligne(regen, 'MB3').annulee).toBe(true);
  });

  it('validation (RE), réouverture motivée sans copie, plus de modification une fois validé', async () => {
    await post(`/inscriptions/${conditionnel}/programme/valider`, 're').expect(200);
    const ms2 = await matiere('MS2', jeu.formationL1);
    const dette = { matiereId: ms2, motif: 'Dette fixée par le jury', referencePv: 'PV-JURY-L1' };
    expect((await post(`/inscriptions/${conditionnel}/programme/lignes`, 'gs', dette).expect(409)).body.code).toBe(
      'ETAT_INVALIDE',
    );
    await post(`/inscriptions/${conditionnel}/programme/rouvrir`, 'gs', { motif: 'Erreur de dette' }).expect(403);
    await post(`/inscriptions/${conditionnel}/programme/rouvrir`, 're', {}).expect(400);
    const p = (
      await post(`/inscriptions/${conditionnel}/programme/rouvrir`, 're', { motif: 'Dette oubliée au jury' }).expect(
        200,
      )
    ).body as Programme;
    expect(p.validePar).toBeNull();
    await post(`/inscriptions/${conditionnel}/programme/rouvrir`, 're', { motif: 'Dette oubliée au jury' }).expect(409);
    await post(`/inscriptions/${conditionnel}/programme/lignes`, 'gs', dette).expect(201);
  });
});

describe('liste par niveau (É-22, /parcours?niveau=) et son impression', () => {
  const liste = async (niveau: string, compte = 'gs') =>
    (await get(`/parcours?niveau=${niveau}&annee=${jeu.anneeId}`, compte).expect(200)).body as ListeParcours;

  it('F-58 L : GS, RE, RF lisent ; OSN refusé (403) ; niveau inconnu 404', async () => {
    await get(`/parcours?niveau=L1&annee=${jeu.anneeId}`, 'osn').expect(403);
    await get(`/parcours/impression?niveau=L1&annee=${jeu.anneeId}`, 'osn').expect(403);
    await liste('L1', 're');
    await liste('L1', 'rf');
    await get(`/parcours?niveau=ZZ9&annee=${jeu.anneeId}`, 'gs').expect(404);
    await get(`/parcours?annee=pas-un-uuid`, 'gs').expect(400);
  });

  it('critère 7 : L1 ne montre que ses redoublants, les dettes sur ses matières et les passages venus de L1', async () => {
    const l1 = await liste('L1');
    expect(l1.niveaux.map((n) => n.code)).toEqual(['L1', 'L3']);
    expect(l1.niveau?.code).toBe('L1');
    const e3 = l1.redoublants.find((r) => r.inscriptionId === jeu.e.E3.inscriptionId)!;
    expect(e3).toMatchObject({ etatProgramme: 'A_VALIDER', dispensees: ['MA1'] });
    expect(e3.reprises).toContain('MS2');
    expect(e3.redoublements).toEqual({ nombre: 0, maximum: null, depassement: false });
    const dette = l1.dettes.find((d) => d.inscriptionId === conditionnel)!;
    expect(dette).toMatchObject({ niveauInscription: 'L3' });
    expect(dette.codes).toEqual(['MA1', 'MS2']);
    expect(dette.codes).not.toContain('MB3'); // matière de L3 retirée : jamais dans l'onglet L1
    const passage = l1.passages.find((p) => p.inscriptionId === conditionnel)!;
    expect(passage).toMatchObject({ niveauInscription: 'L3', nombreDettes: 2 });
    expect(l1.compteurs).toMatchObject({
      redoublants: l1.redoublants.length,
      dettes: l1.dettes.length,
      passages: l1.passages.length,
    });
    expect(JSON.stringify(l1)).not.toContain('noteFinale');
    // L3 : ni le redoublant de L1, ni les dettes de L1 ; le conditionnel n'y est pas « venu de L3 ».
    const l3 = await liste('L3');
    expect(l3.redoublants.some((r) => r.inscriptionId === jeu.e.E3.inscriptionId)).toBe(false);
    expect(l3.dettes.some((d) => d.inscriptionId === conditionnel)).toBe(false);
    expect(l3.passages.some((p) => p.inscriptionId === conditionnel)).toBe(false);
  });

  it('impression : PDF des trois sections, en-tête de l’établissement en vigueur (invariant 9)', async () => {
    const r = await http()
      .get(api(`/parcours/impression?niveau=L1&annee=${jeu.anneeId}&langue=fr`))
      .set('Cookie', c.rf!)
      .buffer(true)
      .expect(200);
    expect(r.headers['content-type']).toContain('application/pdf');
    expect(r.headers['content-disposition']).toContain('parcours-l1-');
    const etablissement = await db.etablissement.findFirstOrThrow({
      where: { enVigueur: true, dateEffet: { lte: new Date() } },
      orderBy: { version: 'desc' },
    });
    const premiere = (etablissement.lignesEnteteFr as string[])[0];
    if (premiere) expect(html).toContain(echapper(premiere));
    expect(html).toContain('Redoublants du niveau');
    expect(html).toContain('Passages conditionnels vers le niveau supérieur');
    expect(html).toContain('CONDITIONNEL');
  });
});
