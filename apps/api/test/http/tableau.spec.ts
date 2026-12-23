// Tableau de bord (É-02, I1-11 et I2-10) : cartes selon les droits, compteurs exacts sur un jeu d'essai isolé (année
// propre, voir examens-fixture.ts), aucune identité dans les réponses des opérateurs de saisie (DA-42).
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { Carte, TableauDeBord } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const c: Record<string, string> = {};
const ids: Record<string, string> = {};
const circuit: { session?: string; mcom?: string } = {}; // session S1 et épreuve MCOM, reprises par « à qui le tour »
const http = () => request(app.getHttpServer());
const COMPTES: Record<string, string[]> = {
  gs: ['GS'],
  ose: ['OSE'],
  osn: ['OSN'],
  re: ['RE'],
  sj: ['SJ'],
  rf: ['RF'],
  ens: ['ENS'],
  adm: ['ADM'],
};

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  for (const [nom, profils] of Object.entries(COMPTES)) {
    ids[nom] = await preparerCompte(db, `tb.${nom}`, { profils });
    c[nom] = await connecter(app, `tb.${nom}`);
  }
  jeu = await creerJeuExamen(db, ids.gs!);
}, 120_000);
afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

async function tableau(compte: string): Promise<TableauDeBord> {
  return (await http().get(`/api/v1/tableau-de-bord?annee=${jeu.anneeId}`).set('Cookie', c[compte]!).expect(200))
    .body as TableauDeBord;
}
const carte = (t: TableauDeBord, code: Carte['code']) => t.cartes.find((x) => x.code === code);
const codes = (t: TableauDeBord) => t.cartes.map((x) => x.code);
// Compteur d'un code de matière : somme des détails (une matière par formation pour une matière commune).
const detail = (k: Carte | undefined, code: string) =>
  (k?.details ?? []).filter((d) => d.code === code).reduce((s, d) => s + d.compteur, 0);

function sansIdentite(corps: unknown): void {
  const brut = JSON.stringify(corps);
  for (const e of Object.values(jeu.e))
    for (const x of [e.matricule, e.noms, e.inscriptionId, e.etudiantId]) expect(brut).not.toContain(x);
  expect(brut).not.toMatch(/matricule|"noms"|inscriptionId|etudiantId/i);
}

describe('É-02 tableau de bord', () => {
  it('connexion exigée ; année inconnue : 404', async () => {
    await http().get('/api/v1/tableau-de-bord').expect(401);
    await http()
      .get('/api/v1/tableau-de-bord?annee=00000000-0000-4000-8000-000000000000')
      .set('Cookie', c.gs!)
      .expect(404);
  });

  it('bandeau : nom, profils avec libellé, année ; sans carte pour l’administrateur (critère 3)', async () => {
    const t = await tableau('adm');
    expect(t.utilisateur.nom).toBe('TB.ADM');
    expect(t.profils).toEqual([{ code: 'ADM', libelle: 'Administrateur système' }]);
    expect(t.annee).toEqual({ id: jeu.anneeId, libelle: jeu.libelle });
    expect(t.cartes).toEqual([]);
    expect(t.indicateurs).toBeNull();
    expect(t.aQuiLeTour).toBeNull(); // aucun droit du circuit des examens
    // Sans paramètre : l'année ouverte (ou aucune).
    await http().get('/api/v1/tableau-de-bord').set('Cookie', c.adm!).expect(200);
  });

  it('GS : programme de redoublant à générer, import en attente, indicateurs clés', async () => {
    await db.lotImport.create({
      data: {
        type: 'ETUDIANTS',
        fichierChemin: 'x',
        nomFichier: 'x.xlsx',
        mappingColonnes: {},
        rapport: {},
        auteurId: ids.gs!,
      },
    });
    const t = await tableau('gs');
    expect(carte(t, 'PROGRAMMES_A_GENERER')).toMatchObject({ compteur: 1, ecran: 'E-22' });
    expect(carte(t, 'IMPORTS_EN_ATTENTE')?.compteur).toBeGreaterThanOrEqual(1);
    expect(t.indicateurs?.inscrits).toBe(7);
    expect(t.indicateurs!.payantsS1).toBeLessThanOrEqual(7);
    // Cartes d'autres droits : jamais servies à GS (critère 1).
    expect(codes(t)).not.toContain('EN_TETES_MANQUANTS');
    expect(codes(await tableau('re'))).not.toContain('IMPORTS_EN_ATTENTE');
  });

  it('RE : programme à valider après génération ; GS n’a plus rien à générer', async () => {
    await http().post('/api/v1/programmes/generer').set('Cookie', c.gs!).send({ annee: jeu.anneeId }).expect(200);
    expect(carte(await tableau('gs'), 'PROGRAMMES_A_GENERER')).toBeUndefined();
    expect(carte(await tableau('re'), 'PROGRAMMES_A_VALIDER')?.compteur).toBe(1);
  });

  it('OSE : notes de TD manquantes par matière ; RE : notes de TD à valider', async () => {
    const avant = carte(await tableau('ose'), 'NOTES_TD_MANQUANTES');
    // MCOM : E1, E2, E5, E7 (L1) et E4, E6 (L3) ; le redoublant E3 n'est pas compté (programme non validé).
    expect(detail(avant, 'MCOM')).toBe(6);
    expect(avant!.compteur).toBe(avant!.details.reduce((s, d) => s + d.compteur, 0));
    const mcom = (await db.ligneProgramme.findFirstOrThrow({
      where: { inscriptionId: jeu.e.E1.inscriptionId, matiere: { code: 'MCOM' } },
    }))!;
    await db.noteTd.create({
      data: {
        inscriptionId: jeu.e.E1.inscriptionId,
        matiereId: mcom.matiereId,
        version: 1,
        presenceParticipation: '6',
        controleContinu: '9',
        total: '15',
        auteurId: ids.ose!,
      },
    });
    expect(detail(carte(await tableau('ose'), 'NOTES_TD_MANQUANTES'), 'MCOM')).toBe(5);
    expect(detail(carte(await tableau('re'), 'NOTES_TD_A_VALIDER'), 'MCOM')).toBe(1);
    // Enseignant : périmètre « matieres », saisie des TD fermée par le jeu de règles (Q13) → aucune carte.
    expect(codes(await tableau('ens'))).toEqual([]);
  });

  it('OSE, OSN, RE : en-têtes manquants, copies sans note, épreuves à contrôler — sans identité (DA-42)', async () => {
    const s = await http()
      .post('/api/v1/sessions')
      .set('Cookie', c.re!)
      .send({ anneeId: jeu.anneeId, semestre: 1 })
      .expect(201);
    const epreuves = (await http().get(`/api/v1/sessions/${s.body.id}/epreuves`).set('Cookie', c.re!).expect(200))
      .body as { id: string; codeMatiere: string }[];
    const mcom = epreuves.find((e) => e.codeMatiere === 'MCOM')!.id;
    Object.assign(circuit, { session: s.body.id, mcom });

    let ose = await tableau('ose');
    expect(detail(carte(ose, 'EN_TETES_MANQUANTS'), 'MCOM')).toBe(6);
    expect(carte(ose, 'EN_TETES_MANQUANTS')?.details.find((d) => d.code === 'MCOM')?.id).toBe(mcom);
    expect(ose.sessions).toEqual([{ id: s.body.id, semestre: 1, type: 'NORMALE', etat: 'OUVERTE', progression: 0 }]);
    expect(carte(await tableau('osn'), 'COPIES_SANS_NOTE')).toBeUndefined();

    // RG-59 : nombre d'émargés avant tout en-tête.
    await http().put(`/api/v1/epreuves/${mcom}/presents`).set('Cookie', c.ose!).send({ nombre: 6 }).expect(200);
    await http()
      .post(`/api/v1/epreuves/${mcom}/copies`)
      .set('Cookie', c.ose!)
      .send({ numeroAnonymat: '0701', matricule: jeu.e.E1.matricule })
      .expect(201);
    ose = await tableau('ose');
    expect(detail(carte(ose, 'EN_TETES_MANQUANTS'), 'MCOM')).toBe(5);
    expect(ose.sessions[0]).toMatchObject({ etat: 'SAISIE', progression: 13 });
    sansIdentite(ose);

    const osn = await tableau('osn');
    expect(carte(osn, 'COPIES_SANS_NOTE')).toMatchObject({ compteur: 1, ecran: 'E-11' });
    expect(Object.keys(osn).sort()).toEqual([
      'aQuiLeTour',
      'annee',
      'cartes',
      'indicateurs',
      'profils',
      'sessions',
      'utilisateur',
    ]);
    sansIdentite(osn);
    expect(carte(await tableau('re'), 'EPREUVES_A_CONTROLER')).toBeUndefined();

    const copie = await db.copie.findFirstOrThrow({ where: { epreuveId: mcom, annulee: false } });
    await http()
      .put(`/api/v1/copies/${copie.id}/note`)
      .set('Cookie', c.osn!)
      .send({ note: '12', version: 0 })
      .expect(200);
    expect(carte(await tableau('osn'), 'COPIES_SANS_NOTE')).toBeUndefined();
    const re = carte(await tableau('re'), 'EPREUVES_A_CONTROLER');
    expect(re?.compteur).toBe(1);
    expect(detail(re, 'MCOM')).toBe(1);
  });

  it('à qui le tour (DA-72) : étape et droit attendu par épreuve, d’abord ce qui attend le compte, sans identité', async () => {
    const mcom = circuit.mcom!;
    const ligne = (t: TableauDeBord) => t.aQuiLeTour?.epreuves.find((e) => e.epreuveId === mcom);
    const premiere = (t: TableauDeBord) => t.aQuiLeTour!.epreuves[0]!;
    // Sans droit du circuit (F-20 E, F-23 E, F-25 V, F-26 E) : pas de bloc.
    for (const compte of ['gs', 'sj', 'adm']) expect((await tableau(compte)).aQuiLeTour).toBeNull();

    // MCOM : émargés saisis, un en-tête, une note ; en-têtes non validés → opérateur des en-têtes.
    const ose = await tableau('ose');
    expect(ligne(ose)).toMatchObject({
      sessionId: circuit.session,
      semestre: 1,
      type: 'NORMALE',
      code: 'MCOM',
      etape: 'EN_TETES',
      renvoi: false,
      attendu: { fonction: 'F-20', niveau: 'E' },
      pourMoi: true,
    });
    // Les autres épreuves de la session attendent le nombre d'émargés, aussi de l'opérateur des en-têtes.
    const autres = ose.aQuiLeTour!.epreuves.filter((e) => e.epreuveId !== mcom);
    expect(autres.length).toBeGreaterThan(0);
    expect(autres.every((e) => e.etape === 'EMARGES' && e.pourMoi)).toBe(true);
    // Rôles : profils qui portent chaque droit attendu, libellés dans les deux langues (habilitations.yaml).
    expect(ose.aQuiLeTour!.roles).toContainEqual({
      fonction: 'F-23',
      niveau: 'E',
      profils: [
        { code: 'OSN', libelle: "Opérateur de saisie des notes d'examen", libelleEn: 'Exam mark entry operator' },
      ],
    });
    sansIdentite(ose);
    expect(ligne(await tableau('osn'))).toMatchObject({ etape: 'EN_TETES', pourMoi: false });

    // En-têtes validés → l'opérateur des notes ; l'épreuve passe en tête de sa liste.
    await http().post(`/api/v1/epreuves/${mcom}/terminer-en-tetes`).set('Cookie', c.ose!).send({}).expect(200);
    const osn = await tableau('osn');
    expect(premiere(osn)).toMatchObject({ epreuveId: mcom, etape: 'NOTES', pourMoi: true });
    expect(ligne(await tableau('ose'))).toMatchObject({ etape: 'NOTES', pourMoi: false });
    sansIdentite(osn);

    // Notes validées → contrôle par le responsable des examens.
    await http().post(`/api/v1/epreuves/${mcom}/terminer-notes`).set('Cookie', c.osn!).send({}).expect(200);
    expect(premiere(await tableau('re'))).toMatchObject({
      epreuveId: mcom,
      etape: 'CONTROLE',
      attendu: { fonction: 'F-25', niveau: 'V' },
      pourMoi: true,
    });

    // Renvoi des notes (RG-60) → de nouveau à l'opérateur des notes, marqué « renvoi ».
    await http()
      .post(`/api/v1/epreuves/${mcom}/renvoyer-saisie`)
      .set('Cookie', c.re!)
      .send({ cible: 'NOTES', motif: 'Note mal reportée depuis la fiche de report' })
      .expect(200);
    expect(premiere(await tableau('osn'))).toMatchObject({ epreuveId: mcom, etape: 'NOTES', renvoi: true });
    expect(ligne(await tableau('re'))).toMatchObject({ etape: 'NOTES', renvoi: true, pourMoi: false });
  });

  it('SJ : sessions en PV provisoire', async () => {
    await db.session.create({ data: { anneeId: jeu.anneeId, semestre: 2, type: 'NORMALE', etat: 'PV_PROVISOIRE' } });
    expect(carte(await tableau('sj'), 'SESSIONS_PV_PROVISOIRE')).toMatchObject({ compteur: 1, ecran: 'E-15' });
  });

  it('RF : validations en attente (corrections d’identité, moratoires, annulations de paiement)', async () => {
    const avant = await tableau('rf');
    const n = (code: Carte['code']) => carte(avant, code)?.compteur ?? 0;
    await db.correctionIdentite.create({
      data: {
        etudiantId: jeu.e.E1.etudiantId,
        champ: 'lieuNaissance',
        ancienneValeur: 'Ebolowa',
        nouvelleValeur: 'Kribi',
        motif: 'Erreur de saisie constatée',
        demandeParId: ids.gs!,
      },
    });
    await db.moratoire.create({
      data: {
        inscriptionId: jeu.e.E2.inscriptionId,
        referenceDecision: 'TB-001',
        dateDecision: new Date('2001-10-10'),
        echeance: new Date('2002-01-10'),
        semestres: [1],
        saisiParId: ids.gs!,
      },
    });
    const p = await db.paiement.findFirstOrThrow({ where: { inscriptionId: jeu.e.E1.inscriptionId } });
    await db.paiement.update({
      where: { id: p.id },
      data: { annulationDemandeeLe: new Date(), annuleParId: ids.gs!, motifAnnulation: 'Reçu saisi en double' },
    });
    const apres = await tableau('rf');
    expect(carte(apres, 'CORRECTIONS_A_VALIDER')?.compteur).toBe(n('CORRECTIONS_A_VALIDER') + 1);
    expect(carte(apres, 'MORATOIRES_A_VALIDER')?.compteur).toBe(n('MORATOIRES_A_VALIDER') + 1);
    expect(carte(apres, 'ANNULATIONS_PAIEMENT')?.compteur).toBe(n('ANNULATIONS_PAIEMENT') + 1);
    expect(apres.indicateurs?.inscrits).toBe(7);
    // GS n'a pas ces droits de validation.
    expect(codes(await tableau('gs'))).not.toContain('CORRECTIONS_A_VALIDER');
  });
});
