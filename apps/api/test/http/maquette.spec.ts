// É-03 maquette de l'année (I1-06) : années (F-01), duplication (F-04), formations (F-02), UE et matières (F-03) ;
// critères 1 à 10 (le 11, traduction automatique, relève de la version 1.1), RG-02, RG-05, RG-32, RG-45 § 6.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { Annee, Formation, Maquette } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { ANNEE, semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { noter, nouvelleAnnee } from './parametrage-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
const cookies: Record<string, string> = {};
const http = () => request(app.getHttpServer());
let anneeDuJeu = '';

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  for (const p of ['GS', 'RF', 'RE', 'ENS']) {
    await preparerCompte(db, `test.mqt.${p.toLowerCase()}`, { profils: [p] });
    cookies[p] = await connecter(app, `test.mqt.${p.toLowerCase()}`);
  }
  anneeDuJeu = (await db.anneeAcademique.findUniqueOrThrow({ where: { libelle: ANNEE } })).id;
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

const formation = async (anneeId: string, niveau: string, filiere: string, specialite?: string) =>
  (
    await http()
      .post('/api/v1/formations')
      .set('Cookie', cookies.GS!)
      .send({ anneeId, niveau, filiere, specialite })
      .expect(201)
  ).body as Formation;

const ue = (formationId: string, code: string, credits: string, semestre = 1) =>
  http()
    .post(`/api/v1/formations/${formationId}/ues`)
    .set('Cookie', cookies.GS!)
    .send({ code, intitule: `UE ${code}`, intituleEn: `Unit ${code}`, semestre, credits });

const matiere = (ueId: string, code: string, credits: string, poidsEe = 70, poidsTd = 30) =>
  http()
    .post(`/api/v1/ues/${ueId}/matieres`)
    .set('Cookie', cookies.GS!)
    .send({ code, intitule: `Matière ${code}`, credits, poidsEe, poidsTd });

const maquette = async (formationId: string, profil = 'GS') =>
  (await http().get(`/api/v1/formations/${formationId}/ues`).set('Cookie', cookies[profil]!).expect(200))
    .body as Maquette;

describe('É-03 années académiques (F-01)', () => {
  it('création en préparation, libellé unique et contrôlé ; ouverture réservée au responsable de la faculté', async () => {
    const a = await nouvelleAnnee(app, cookies.GS!);
    expect(a).toMatchObject({ statut: 'EN_PREPARATION', formations: 0, inscrits: 0, version: 1 });
    const doublon = await http()
      .post('/api/v1/annees')
      .set('Cookie', cookies.GS!)
      .send({ libelle: a.libelle, dateDebut: a.dateDebut, dateFin: a.dateFin })
      .expect(409);
    expect(doublon.body).toMatchObject({ code: 'DOUBLON', message: `L'année ${a.libelle} existe déjà.` });
    const libelle = await http()
      .post('/api/v1/annees')
      .set('Cookie', cookies.GS!)
      .send({ libelle: '2030-2032', dateDebut: '2030-10-01', dateFin: '2031-09-30' })
      .expect(400);
    expect(libelle.body.champ).toBe('libelle');
    // 8.6-a : dates hors du libellé (400), puis dates qui chevauchent une autre année (409, rien n'est créé).
    const debut = Number(a.libelle.slice(0, 4));
    const horsLibelle = await http()
      .post('/api/v1/annees')
      .set('Cookie', cookies.GS!)
      .send({ libelle: `${debut + 1}-${debut + 2}`, dateDebut: '2020-10-01', dateFin: '2021-09-30' })
      .expect(400);
    expect(horsLibelle.body.champ).toBe('dateDebut');
    const voisine = `${debut + 1}-${debut + 2}`;
    // La base de test n'est jamais vidée : l'année voisine peut exister d'une exécution précédente.
    if (!(await db.anneeAcademique.findUnique({ where: { libelle: voisine } }))) {
      const chevauche = await http()
        .post('/api/v1/annees')
        .set('Cookie', cookies.GS!)
        .send({ libelle: voisine, dateDebut: `${debut + 1}-09-01`, dateFin: `${debut + 2}-08-31` })
        .expect(409);
      expect(chevauche.body).toMatchObject({ code: 'DOUBLON', champ: 'dateDebut', params: { libelle: a.libelle } });
      expect(await db.anneeAcademique.count({ where: { libelle: voisine } })).toBe(0);
    }
    await http().post(`/api/v1/annees/${a.id}/valider`).set('Cookie', cookies.GS!).send({}).expect(403);
    // Une seule année ouverte : celle du jeu de données l'est déjà.
    const refus = await http().post(`/api/v1/annees/${a.id}/valider`).set('Cookie', cookies.RF!).send({}).expect(422);
    expect(refus.body.message).toContain(ANNEE);
    const liste = (await http().get('/api/v1/annees').set('Cookie', cookies.RE!).expect(200)).body as Annee[];
    expect(liste.find((x) => x.libelle === ANNEE)).toMatchObject({ statut: 'OUVERTE', formations: 10 });
  });

  it('ouverture puis clôture motivée (sessions verrouillées) ; une année clôturée est en lecture seule', async () => {
    const a = await nouvelleAnnee(app, cookies.GS!);
    await db.anneeAcademique.update({ where: { id: anneeDuJeu }, data: { statut: 'CLOTUREE' } });
    try {
      const ouverte = await http()
        .post(`/api/v1/annees/${a.id}/valider`)
        .set('Cookie', cookies.RF!)
        .send({ version: a.version })
        .expect(200);
      expect(ouverte.body).toMatchObject({ statut: 'OUVERTE', version: a.version + 1 });
      expect(ouverte.body.valideLe).toBeTruthy();
      await http().post(`/api/v1/annees/${a.id}/valider`).set('Cookie', cookies.RF!).send({}).expect(409);
      const session = await db.session.create({ data: { anneeId: a.id, semestre: 1, type: 'NORMALE' } });
      const motif = { motif: 'Fin de l’année académique de test' };
      await http().post(`/api/v1/annees/${a.id}/cloturer`).set('Cookie', cookies.RF!).send({}).expect(400);
      const sessions = await http().post(`/api/v1/annees/${a.id}/cloturer`).set('Cookie', cookies.RF!).send(motif);
      expect(sessions.status).toBe(422);
      expect(sessions.body.message).toBe('Toutes les sessions doivent être verrouillées.');
      await db.session.update({ where: { id: session.id }, data: { etat: 'VERROUILLEE' } });
      await http()
        .post(`/api/v1/annees/${a.id}/cloturer`)
        .set('Cookie', cookies.RF!)
        .send({ ...motif, version: a.version })
        .expect(409);
      const close = await http().post(`/api/v1/annees/${a.id}/cloturer`).set('Cookie', cookies.RF!).send(motif);
      expect(close.body).toMatchObject({ statut: 'CLOTUREE', motifCloture: motif.motif });
      const lecture = await http()
        .post('/api/v1/formations')
        .set('Cookie', cookies.GS!)
        .send({ anneeId: a.id, niveau: 'L1', filiere: 'SEG' })
        .expect(422);
      expect(lecture.body.message).toContain('clôturée');
      expect(
        await db.journalAudit.count({ where: { objetId: a.id, action: { in: ['ANNEE_VALIDEE', 'ANNEE_CLOTUREE'] } } }),
      ).toBe(2);
    } finally {
      // Quoi qu'il arrive, l'année du jeu de données redevient la seule ouverte (les autres tests en dépendent).
      await db.anneeAcademique.updateMany({ where: { id: a.id, statut: 'OUVERTE' }, data: { statut: 'CLOTUREE' } });
      await db.anneeAcademique.update({ where: { id: anneeDuJeu }, data: { statut: 'OUVERTE' } });
    }
  });
});

describe('É-03 maquette (F-02, F-03)', () => {
  let annee: Annee;
  let l1: Formation;
  beforeAll(async () => {
    annee = await nouvelleAnnee(app, cookies.GS!);
    l1 = await formation(annee.id, 'L1', 'SEG');
  });

  it('critère 1 : L1 tronc commun, 2 UE au semestre 1 et 3 matières chacune', async () => {
    for (const [k, code] of ['ECO101', 'GES101'].entries()) {
      const u = await ue(l1.id, code, '6').expect(201);
      const ueId = (u.body as Maquette).ues.find((x) => x.code === code)!.id;
      await matiere(ueId, `${code.slice(0, 3)}110${k}`, '2').expect(201);
      await matiere(ueId, `${code.slice(0, 3)}111${k}`, '2', 100, 0).expect(201);
      await matiere(ueId, `${code.slice(0, 3)}112${k}`, '2').expect(201);
    }
    const m = await maquette(l1.id);
    expect(m.formation).toMatchObject({ intitule: 'L1 SEG', specialite: null, credits: '12', ues: 2 });
    expect(m.ues.map((u) => [u.code, u.semestre, u.matieres.length, u.coherente])).toEqual([
      ['ECO101', 1, 3, true],
      ['GES101', 1, 3, true],
    ]);
    expect(m.ues[0]!.matieres[1]).toMatchObject({ poidsEe: 100, poidsTd: 0, avecTd: false, responsable: null });
    expect(m.sansResponsable).toBe(6);
    // La maquette est aussi servie sous /maquette (aperçu du cartouche du PV).
    const alias = await http().get(`/api/v1/formations/${l1.id}/maquette`).set('Cookie', cookies.RE!).expect(200);
    expect(alias.body.ues).toHaveLength(2);
  });

  it('critère 3 : code en double refusé avec message (UE dans la formation, matière dans l’UE)', async () => {
    const r = await ue(l1.id, 'ECO101', '6').expect(409);
    expect(r.body).toMatchObject({
      code: 'DOUBLON',
      champ: 'code',
      message: 'Le code ECO101 existe déjà dans cette formation.',
    });
    const ueId = (await maquette(l1.id)).ues[0]!.id;
    const m = await matiere(ueId, 'eco1100', '2').expect(409);
    expect(m.body.message).toBe('Le code ECO1100 existe déjà dans cette UE.');
    expect(
      (
        await http()
          .post('/api/v1/formations')
          .set('Cookie', cookies.GS!)
          .send({ anneeId: annee.id, niveau: 'L1', filiere: 'SEG' })
      ).status,
    ).toBe(409);
  });

  it('critère 4 : l’enseignant lit la maquette et ne peut rien écrire', async () => {
    expect((await maquette(l1.id, 'ENS')).ues).toHaveLength(2);
    await http().post(`/api/v1/formations/${l1.id}/ues`).set('Cookie', cookies.ENS!).send({}).expect(403);
    await http().post(`/api/v1/formations/${l1.id}/valider-maquette`).set('Cookie', cookies.ENS!).expect(403);
    await http().post('/api/v1/formations').set('Cookie', cookies.RE!).send({}).expect(403);
  });

  it('critère 5 : toute écriture est journalisée (MAQUETTE_MODIFIEE), version vérifiée', async () => {
    const u = (await maquette(l1.id)).ues[0]!;
    const r = await http()
      .patch(`/api/v1/ues/${u.id}`)
      .set('Cookie', cookies.GS!)
      .send({ intituleEn: 'Economics I', version: u.version })
      .expect(200);
    expect((r.body as Maquette).ues[0]).toMatchObject({ intituleEn: 'Economics I', version: u.version + 1 });
    const perimee = await http()
      .patch(`/api/v1/ues/${u.id}`)
      .set('Cookie', cookies.GS!)
      .send({ intitule: 'Autre', version: u.version })
      .expect(409);
    expect(perimee.body.code).toBe('VERSION_PERIMEE');
    const lignes = await db.journalAudit.findMany({ where: { objetId: u.id, action: 'MAQUETTE_MODIFIEE' } });
    expect(lignes).toHaveLength(2); // création et modification
    expect(lignes[1]!.nouvelleValeur).toEqual({ intituleEn: 'Economics I' });
    expect(await db.journalAudit.count({ where: { objetId: l1.id, action: 'MAQUETTE_MODIFIEE' } })).toBe(1);
  });

  it('critères 6 et 7 : UE sans matière refusée ; écart de crédits signalé et bloquant ; maquette cohérente validée', async () => {
    const vide = await ue(l1.id, 'ECO110', '6').expect(201);
    const ueId = (vide.body as Maquette).ues.find((x) => x.code === 'ECO110')!.id;
    const refus = await http()
      .post(`/api/v1/formations/${l1.id}/valider-maquette`)
      .set('Cookie', cookies.GS!)
      .expect(422);
    expect(refus.body.message).toBe('Une UE contient au moins une matière (sans matière : ECO110).');
    await matiere(ueId, 'ECO1101', '3').expect(201);
    await matiere(ueId, 'ECO1102', '2').expect(201);
    const ecart = await http()
      .post(`/api/v1/formations/${l1.id}/valider-maquette`)
      .set('Cookie', cookies.GS!)
      .expect(200);
    expect(ecart.body).toMatchObject({ valide: false, credits: '18' });
    expect(ecart.body.ecarts).toEqual([
      {
        ueId,
        ue: 'ECO110',
        declares: '6',
        matieres: '5',
        message: 'UE ECO110 : 6 crédits déclarés, 5 crédits de matières.',
      },
    ]);
    const u = (await maquette(l1.id)).ues.find((x) => x.code === 'ECO110')!;
    await http()
      .patch(`/api/v1/ues/${u.id}`)
      .set('Cookie', cookies.GS!)
      .send({ credits: 5, version: u.version })
      .expect(200);
    const ok = await http().post(`/api/v1/formations/${l1.id}/valider-maquette`).set('Cookie', cookies.GS!).expect(200);
    expect(ok.body).toMatchObject({ valide: true, ecarts: [], credits: '17' });
    expect((await maquette(l1.id)).formation.maquetteValideeLe).toBeTruthy();
    expect(await db.journalAudit.count({ where: { objetId: l1.id, action: 'MAQUETTE_VALIDEE' } })).toBe(1);
  });

  it('critère 8 : L3 Gestion avec deux spécialités = deux formations, chacune sa maquette ; RG-32 contrôlée', async () => {
    const cca = await formation(annee.id, 'L3', 'GES', 'CCA');
    const emi = await formation(annee.id, 'L3', 'GES', 'EMI');
    expect(cca.id).not.toBe(emi.id);
    await ue(cca.id, 'CCA301', '6').expect(201);
    expect((await maquette(emi.id)).ues).toHaveLength(0);
    const liste = (await http().get(`/api/v1/formations?annee=${annee.id}`).set('Cookie', cookies.RE!).expect(200))
      .body as Formation[];
    expect(liste.map((f) => f.intitule)).toEqual(['L1 SEG', 'L3 CCA', 'L3 EMI']);
    const regle = (corps: object) =>
      http()
        .post('/api/v1/formations')
        .set('Cookie', cookies.GS!)
        .send({ anneeId: annee.id, ...corps });
    expect((await regle({ niveau: 'L1', filiere: 'SEG', specialite: 'CCA' }).expect(422)).body.champ).toBe(
      'specialite',
    );
    expect((await regle({ niveau: 'L3', filiere: 'GES' }).expect(422)).body.message).toBe(
      'À partir du niveau L3, une formation a une spécialité.',
    );
    expect((await regle({ niveau: 'L3', filiere: 'ECO', specialite: 'CCA' }).expect(422)).body.champ).toBe(
      'specialite',
    );
    expect((await regle({ niveau: 'X9', filiere: 'SEG' }).expect(422)).body.champ).toBe('niveau');
    expect((await regle({ niveau: 'L1', filiere: 'XXX' }).expect(422)).body.champ).toBe('filiere');
    expect((await regle({ niveau: 'L3', filiere: 'GES', specialite: 'ZZZ' }).expect(422)).body.champ).toBe(
      'specialite',
    );
  });

  it('critère 10 : %EE + %TD + %TPE ≠ 100 refusé, à la création comme à la modification', async () => {
    const ueId = (await maquette(l1.id)).ues[0]!.id;
    const r = await matiere(ueId, 'MAT1402', '2', 60, 30).expect(400);
    expect(r.body).toMatchObject({
      code: 'VALIDATION',
      champ: 'poidsEe',
      message: 'Les pourcentages de MAT1402 totalisent 90 % au lieu de 100 %.',
    });
    const m = (await maquette(l1.id)).ues[0]!.matieres[0]!;
    const p = await http()
      .patch(`/api/v1/matieres/${m.id}`)
      .set('Cookie', cookies.GS!)
      .send({ poidsTd: 20, version: m.version })
      .expect(422);
    expect(p.body.message).toBe(`Les pourcentages de ${m.code} totalisent 90 % au lieu de 100 %.`);
    const ok = await http()
      .patch(`/api/v1/matieres/${m.id}`)
      .set('Cookie', cookies.GS!)
      .send({ poidsEe: 100, poidsTd: 0, credits: '2', modeTd: 'CC_SEUL', version: m.version })
      .expect(200);
    expect((ok.body as Maquette).ues[0]!.matieres[0]).toMatchObject({ poidsEe: 100, avecTd: false, modeTd: 'CC_SEUL' });
    // Contrainte C4 en base, même si un défaut de code la contournait.
    await expect(db.matiere.update({ where: { id: m.id }, data: { poidsTd: 50 } })).rejects.toThrow();
    await expect(db.matiere.update({ where: { id: m.id }, data: { credits: 0 } })).rejects.toThrow();
  });

  it('RG-45 § 6 : une note dans le semestre fige crédits et pondérations ; l’intitulé reste modifiable', async () => {
    const s2 = await ue(l1.id, 'ECO120', '4', 2).expect(201);
    const u = (s2.body as Maquette).ues.find((x) => x.code === 'ECO120')!;
    const m = (await matiere(u.id, 'ECO1201', '4').expect(201)).body as Maquette;
    const mat = m.ues.find((x) => x.code === 'ECO120')!.matieres[0]!;
    await noter(db, mat.id);
    const apres = await maquette(l1.id);
    expect(apres.ues.find((x) => x.code === 'ECO120')!.verrouillee).toBe(true);
    expect(apres.ues.find((x) => x.code === 'ECO101')!.verrouillee).toBe(false);
    const refus = await http()
      .patch(`/api/v1/matieres/${mat.id}`)
      .set('Cookie', cookies.GS!)
      .send({ credits: '3', version: mat.version })
      .expect(422);
    expect(refus.body.message).toContain('semestre 2');
    await http()
      .patch(`/api/v1/ues/${u.id}`)
      .set('Cookie', cookies.GS!)
      .send({ credits: '3', version: u.version })
      .expect(422);
    await ue(l1.id, 'ECO121', '4', 2).expect(422);
    await matiere(u.id, 'ECO1202', '2').expect(422);
    // Passer une UE du semestre 1 au semestre 2 est aussi refusé.
    const s1 = apres.ues.find((x) => x.code === 'ECO101')!;
    await http()
      .patch(`/api/v1/ues/${s1.id}`)
      .set('Cookie', cookies.GS!)
      .send({ semestre: 2, version: s1.version })
      .expect(422);
    await http()
      .patch(`/api/v1/matieres/${mat.id}`)
      .set('Cookie', cookies.GS!)
      .send({ intitule: 'Économie monétaire', credits: '4.00', version: mat.version })
      .expect(200);
    await http()
      .patch(`/api/v1/ues/${u.id}`)
      .set('Cookie', cookies.GS!)
      .send({ code: 'ECO122', version: u.version })
      .expect(422);
  });

  it('introuvables : formation, UE, matière', async () => {
    const inconnu = '00000000-0000-4000-8000-000000000001';
    await http().get(`/api/v1/formations/${inconnu}/ues`).set('Cookie', cookies.GS!).expect(404);
    await ue(inconnu, 'ECO999', '2').expect(404);
    await matiere(inconnu, 'ECO9991', '2').expect(404);
    await http().patch(`/api/v1/ues/${inconnu}`).set('Cookie', cookies.GS!).send({ version: 1 }).expect(404);
    await http().patch(`/api/v1/matieres/${inconnu}`).set('Cookie', cookies.GS!).send({ version: 1 }).expect(404);
  });
});

describe('É-03 duplication (F-04) et maquettes officielles 2025-2026', () => {
  it('critère 2 : duplication → mêmes UE et matières, codes conservés, aucune note copiée', async () => {
    const cible = await nouvelleAnnee(app, cookies.GS!);
    const source = (await http().get(`/api/v1/formations?annee=${anneeDuJeu}`).set('Cookie', cookies.GS!))
      .body as Formation[];
    await http()
      .post(`/api/v1/annees/${cible.id}/dupliquer`)
      .set('Cookie', cookies.RF!)
      .send({ source: anneeDuJeu })
      .expect(403);
    const apercu = await http()
      .post(`/api/v1/annees/${cible.id}/dupliquer`)
      .set('Cookie', cookies.GS!)
      .send({ source: anneeDuJeu, apercu: true, affectations: true })
      .expect(200);
    expect(apercu.body).toMatchObject({ apercu: true, formations: source.length });
    expect(await db.formation.count({ where: { anneeId: cible.id } })).toBe(0);
    const bilan = await http()
      .post(`/api/v1/annees/${cible.id}/dupliquer`)
      .set('Cookie', cookies.GS!)
      .send({ source: anneeDuJeu })
      .expect(200);
    expect(bilan.body).toMatchObject({ apercu: false, formations: 10, affectations: 0 });
    const copies = (await http().get(`/api/v1/formations?annee=${cible.id}`).set('Cookie', cookies.GS!))
      .body as Formation[];
    expect(copies.map((f) => [f.intitule, f.credits])).toEqual(source.map((f) => [f.intitule, f.credits]));
    const codes = async (f: Formation) =>
      (await maquette(f.id)).ues.map(
        (u) => `${u.code}:${u.matieres.map((m) => `${m.code}/${m.poidsEe}/${m.credits}`).join(',')}`,
      );
    expect(await codes(copies[0]!)).toEqual(await codes(source[0]!));
    expect(await db.noteTd.count({ where: { matiere: { ue: { formation: { anneeId: cible.id } } } } })).toBe(0);
    expect(await db.inscription.count({ where: { anneeLibelle: cible.libelle } })).toBe(0);
    const encore = await http()
      .post(`/api/v1/annees/${cible.id}/dupliquer`)
      .set('Cookie', cookies.GS!)
      .send({ source: anneeDuJeu })
      .expect(422);
    expect(encore.body.message).toContain('a déjà une maquette');
    await http()
      .post(`/api/v1/annees/${cible.id}/dupliquer`)
      .set('Cookie', cookies.GS!)
      .send({ source: cible.id })
      .expect(422);
  });

  it('critère 9 : 10 maquettes 2025-2026 à 60 crédits ; TDV3412 (L3 MSO) signalée : 5 déclarés, 7 de matières', async () => {
    const formations = (await http().get('/api/v1/formations').set('Cookie', cookies.GS!).expect(200))
      .body as Formation[];
    expect(formations).toHaveLength(10);
    expect(formations.every((f) => f.credits === '60')).toBe(true);
    const mso = formations.find((f) => f.intitule === 'L3 MSO')!;
    const r = await http().post(`/api/v1/formations/${mso.id}/valider-maquette`).set('Cookie', cookies.GS!).expect(200);
    expect(r.body.valide).toBe(false);
    expect(r.body.ecarts).toEqual([
      expect.objectContaining({
        ue: 'TDV3412',
        declares: '5',
        matieres: '7',
        message: 'UE TDV3412 : 5 crédits déclarés, 7 crédits de matières.',
      }),
    ]);
  });
});
