// É-20 comptes et profils (I1-04 ; F-52, F-53 ; RG-46, RG-50) : critères d'acceptation 1 à 8, validation des
// profils RE et SJ par RF, rôles choisis de l'Agent CISI et dérogation du Doyen (DA-64), mot de passe provisoire,
// déblocage, concurrence. Les profils viennent du fichier des habilitations ; le mode STRICTE et le profil fictif
// TEST sont essayés sur une copie modifiée du fichier.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import YAML from 'yaml';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let stricte: NestExpressApplication;
let db: PrismaClient;
let adm = '';
let admStricte = '';
let rf = '';
let admRf = '';
let admId = '';
let rfId = '';
const http = () => request(app.getHttpServer());
// Identifiants uniques à chaque exécution : la base de test garde les comptes supprimés (identifiant jamais réattribué).
const suffixe = Date.now().toString(36);
const ident = (nom: string) => `${nom}.${suffixe}`;
const MOTIF = 'Décision du chef de la cellule informatique';
const MOTIF_DOYEN = 'Dérogation accordée par le Doyen pour la session de janvier';
// Identifiant fictif : un profil autorisé passe le garde (404 ou 400 ensuite), un profil sans effet reçoit 403.
const INCONNU = '00000000-0000-4000-8000-000000000000';

// Copie du fichier des habilitations en mode STRICTE, avec un profil fictif TEST qui lit F-53 (É-20 critère 5).
function habilitationsDeTest(): string {
  const h = YAML.parse(readFileSync(join(RACINE, 'docs/habilitations.yaml'), 'utf8'));
  h.separation.mode = 'STRICTE';
  h.profils.push('TEST');
  h.libelles.TEST = 'Profil fictif de test';
  h.fonctions['F-53'].droits.TEST = 'L';
  const chemin = join(mkdtempSync(join(tmpdir(), 'habilitations-')), 'habilitations.yaml');
  writeFileSync(chemin, YAML.stringify(h));
  return chemin;
}

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  stricte = await demarrerApplicationTest({
    CONNEXIONS_PAR_MINUTE_ET_IP: '10000',
    HABILITATIONS_FICHIER: habilitationsDeTest(),
  });
  admId = await preparerCompte(db, 'test.adm.comptes', { profils: ['ADM'] });
  rfId = await preparerCompte(db, 'test.rf.comptes', { profils: ['RF'] });
  await preparerCompte(db, 'test.profil.fictif', { profils: ['TEST'] });
  // Cumul ADM + RF (dérogation déjà validée) : attribue (F-53 E) et valide (F-53 V), pour la règle des quatre yeux.
  await preparerCompte(db, 'test.admrf.comptes', { profils: ['ADM', 'RF'] });
  adm = await connecter(app, 'test.adm.comptes');
  rf = await connecter(app, 'test.rf.comptes');
  admRf = await connecter(app, 'test.admrf.comptes');
  admStricte = await connecter(stricte, 'test.adm.comptes');
}, 60_000);
afterAll(async () => {
  await app.close();
  await stricte.close();
  await db.$disconnect();
});

function creer(
  identifiant: string,
  profils: Record<string, unknown>[] = [{ profil: 'GS' }], // au moins un profil à la création (10.1-a)
  a: NestExpressApplication = app,
  cookie = adm,
) {
  return request(a.getHttpServer())
    .post('/api/v1/utilisateurs')
    .set('Cookie', cookie)
    .send({ identifiant, nom: 'NGONO', prenoms: 'Alice', courriel: 'a.ngono@exemple.cm', profils });
}

describe('É-20 création, consultation et modification des comptes (F-52)', () => {
  it('création : mot de passe provisoire renvoyé une seule fois, jamais enregistré ni journalisé', async () => {
    const r = await creer(ident('a.ngono'), [{ profil: 'GS' }]).expect(201);
    const { compte, motDePasseProvisoire } = r.body;
    expect(motDePasseProvisoire).toMatch(/^.{4}-.{4}-.{4}$/);
    expect(compte).toMatchObject({ identifiant: ident('a.ngono'), statut: 'ACTIF', doitChangerMotDePasse: true });
    expect(compte.affectations.map((a: { profil: string }) => a.profil)).toEqual(['GS']);
    const detail = await http().get(`/api/v1/utilisateurs/${compte.id}`).set('Cookie', adm).expect(200);
    expect(JSON.stringify(detail.body)).not.toContain(motDePasseProvisoire);
    expect(detail.body).toMatchObject({ jamaisUtilise: true, operationsJournal: 0, proprecompte: false });
    const journal = await db.journalAudit.findMany({ where: { objetId: compte.id } });
    expect(journal.map((l) => l.action)).toContain('COMPTE_CREE');
    expect(JSON.stringify(journal.map((l) => [l.ancienneValeur, l.nouvelleValeur, l.motif]))).not.toContain(
      motDePasseProvisoire,
    );
    const u = await db.utilisateur.findUniqueOrThrow({ where: { id: compte.id } });
    expect(u.motDePasseHash).toMatch(/^\$argon2id\$/);
    // Première connexion avec le mot de passe provisoire : changement imposé (É-01 critère 4).
    const cookie = await connecter(app, ident('a.ngono'), motDePasseProvisoire);
    const moi = await http().get('/api/v1/moi').set('Cookie', cookie).expect(200);
    expect(moi.body).toMatchObject({ doitChangerMotDePasse: true, droits: {} });
  });

  it('identifiant au mauvais format refusé (400) ; identifiant existant refusé (409 IDENTIFIANT_DEJA_UTILISE)', async () => {
    await creer('A B').expect(400);
    const r = await creer(ident('a.ngono')).expect(409);
    expect(r.body).toMatchObject({ code: 'IDENTIFIANT_DEJA_UTILISE', champ: 'identifiant' });
  });

  it('compte sans aucun profil refusé (422, champ profils) : rien n’est créé (10.1-a)', async () => {
    const r = await creer(ident('sans.profil'), []).expect(422);
    expect(r.body).toMatchObject({ code: 'REGLE_METIER', champ: 'profils' });
    expect(await db.utilisateur.count({ where: { identifiant: ident('sans.profil') } })).toBe(0);
  });

  it('profil inconnu de habilitations.yaml refusé (422)', async () => {
    const r = await creer(ident('inconnu'), [{ profil: 'PROFIL_INEXISTANT' }]).expect(422);
    expect(r.body.champ).toBe('profil');
  });

  it('liste : filtres texte, profil, statut ; consultation ; 404 sur un compte inconnu', async () => {
    await creer(ident('liste'), [{ profil: 'GS' }]).expect(201);
    const r = await http()
      .get(`/api/v1/utilisateurs?q=${ident('liste')}&profil=GS`)
      .set('Cookie', adm)
      .expect(200);
    expect(r.body.map((c: { identifiant: string }) => c.identifiant)).toEqual([ident('liste')]);
    const actifs = await http().get('/api/v1/utilisateurs?statut=ACTIF').set('Cookie', adm).expect(200);
    expect(actifs.body.every((c: { statut: string }) => c.statut === 'ACTIF')).toBe(true);
    const anciens = await http().get('/api/v1/utilisateurs?sansConnexionDepuis=90').set('Cookie', adm).expect(200);
    expect(anciens.body.map((c: { identifiant: string }) => c.identifiant)).toContain(ident('liste'));
    expect(anciens.body.map((c: { identifiant: string }) => c.identifiant)).not.toContain(ident('a.ngono'));
    await http().get('/api/v1/utilisateurs/00000000-0000-4000-8000-000000000000').set('Cookie', adm).expect(404);
  });

  it('modification vérifiée par la version (409 VERSION_PERIMEE) et journalisée ; identifiant non modifiable', async () => {
    const { compte } = (await creer(ident('modif'))).body;
    await http()
      .patch(`/api/v1/utilisateurs/${compte.id}`)
      .set('Cookie', adm)
      .send({ identifiant: 'autre', version: compte.version })
      .expect(400);
    const r = await http()
      .patch(`/api/v1/utilisateurs/${compte.id}`)
      .set('Cookie', adm)
      .send({ nom: 'MBARGA', telephone: '6 91 22 48 15', langue: 'en', version: compte.version })
      .expect(200);
    expect(r.body).toMatchObject({
      nom: 'MBARGA',
      telephone: '+237691224815',
      langue: 'en',
      version: compte.version + 1,
    });
    const perimee = await http()
      .patch(`/api/v1/utilisateurs/${compte.id}`)
      .set('Cookie', adm)
      .send({ nom: 'AUTRE', version: compte.version })
      .expect(409);
    expect(perimee.body.code).toBe('VERSION_PERIMEE');
    const ligne = await db.journalAudit.findFirstOrThrow({ where: { objetId: compte.id, action: 'COMPTE_MODIFIE' } });
    expect(ligne.ancienneValeur).toMatchObject({ nom: 'NGONO' });
  });

  it('réinitialisation du mot de passe : nouveau mot de passe provisoire, sessions fermées', async () => {
    const { compte, motDePasseProvisoire } = (await creer(ident('reinit'), [{ profil: 'GS' }])).body;
    const cookie = await connecter(app, ident('reinit'), motDePasseProvisoire);
    const r = await http().post(`/api/v1/utilisateurs/${compte.id}/mot-de-passe`).set('Cookie', adm).expect(200);
    expect(r.body.motDePasseProvisoire).not.toBe(motDePasseProvisoire);
    await http().get('/api/v1/moi').set('Cookie', cookie).expect(401);
    await connecter(app, ident('reinit'), r.body.motDePasseProvisoire);
    const ligne = await db.journalAudit.findFirstOrThrow({
      where: { objetId: compte.id, action: 'MOT_DE_PASSE_REINITIALISE' },
    });
    expect(JSON.stringify([ligne.ancienneValeur, ligne.nouvelleValeur, ligne.motif])).not.toContain(
      r.body.motDePasseProvisoire,
    );
  });

  it('déblocage d’un compte bloqué après des échecs de connexion ; refusé s’il n’est pas bloqué', async () => {
    const { compte } = (await creer(ident('bloque'))).body;
    await db.utilisateur.update({
      where: { id: compte.id },
      data: { bloqueJusqua: new Date(Date.now() + 600_000), echecsConnexion: 0 },
    });
    const bloques = await http().get('/api/v1/utilisateurs?statut=BLOQUE').set('Cookie', adm).expect(200);
    expect(bloques.body.find((c: { id: string }) => c.id === compte.id)?.bloqueJusqua).not.toBeNull();
    const r = await http().post(`/api/v1/utilisateurs/${compte.id}/debloquer`).set('Cookie', adm).expect(200);
    expect(r.body.bloqueJusqua).toBeNull();
    await http().post(`/api/v1/utilisateurs/${compte.id}/debloquer`).set('Cookie', adm).expect(409);
  });
});

describe('É-20 compatibilité des profils (F-53, partie 86, RG-50)', () => {
  it('critère 1 (mode STRICTE) : OSN refusé à un responsable des examens, avec le message d’incompatibilité', async () => {
    const { compte } = (await creer(ident('re.strict'), [{ profil: 'RE' }], stricte, admStricte).expect(201)).body;
    const r = await request(stricte.getHttpServer())
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', admStricte)
      .send({ profil: 'OSN' })
      .expect(409);
    expect(r.body.code).toBe('PROFILS_INCOMPATIBLES');
    expect(r.body.message).toContain('Opérateur de saisie des notes');
    expect(r.body.message).toContain('Responsable des examens');
  });

  it('critère 1 (mode STRICTE) : OSE et OSN à la même personne refusés, avec le message de séparation', async () => {
    const r = await creer(ident('ose.strict'), [{ profil: 'OSE' }, { profil: 'OSN' }], stricte, admStricte).expect(409);
    expect(r.body.message).toBe(
      'Un même agent ne peut pas saisir les en-têtes et les notes (séparation anonymat / notes).',
    );
    // Tout ou rien : le compte n'a pas été créé.
    expect(await db.utilisateur.findUnique({ where: { identifiant: ident('ose.strict') } })).toBeNull();
    // Le profil composé « Agent CISI » n'existe que pour l'équipe réduite.
    await creer(ident('cisi.strict'), [{ profil: 'AGENT_CISI' }], stricte, admStricte).expect(409);
  });

  it('équipe réduite (mode du fichier) : cumul incompatible permis, journalisé, signalé et soumis au Doyen', async () => {
    const r = await creer(ident('ose.osn'), [{ profil: 'OSE' }, { profil: 'OSN' }]).expect(201);
    expect(r.body.compte.cumuls).toEqual([{ profils: ['OSE', 'OSN'], nature: 'INCOMPATIBLE', condition: null }]);
    // Le profil déjà détenu garde son effet ; le profil ajouté attend la validation expresse du Doyen.
    const etat = (p: string) => r.body.compte.affectations.find((a: { profil: string }) => a.profil === p);
    expect(etat('OSE')).toMatchObject({ enAttenteValidation: false, derogationDoyen: false, enVigueur: true });
    expect(etat('OSN')).toMatchObject({ enAttenteValidation: true, derogationDoyen: true, enVigueur: false });
    const lignes = await db.journalAudit.findMany({ where: { objetId: r.body.compte.id, action: 'CUMUL_SIGNALE' } });
    expect(lignes).toHaveLength(1);
    expect(lignes[0]!.nouvelleValeur).toMatchObject({ mode: 'EQUIPE_REDUITE', validationDoyen: true });
    const signalees = await http().get('/api/v1/affectations-profils').set('Cookie', rf).expect(200);
    expect(
      signalees.body.filter((a: { utilisateur: { id: string } }) => a.utilisateur.id === r.body.compte.id),
    ).toHaveLength(2);
  });

  it('équipe réduite : un profil métier cumulé avec ADM reste sans effet jusqu’à la validation motivée de RF', async () => {
    const { compte } = (await creer(ident('adm.gs'), [{ profil: 'ADM' }])).body;
    // Motif de l'administrateur facultatif (DA-64) : c'est celui du Doyen qui est obligatoire.
    const sans = await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'GS' })
      .expect(201);
    expect(sans.body.affectations.find((a: { profil: string }) => a.profil === 'GS')).toMatchObject({
      derogation: null,
      enAttenteValidation: true,
      derogationDoyen: true,
    });
    const avec = await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'GS', motif: MOTIF })
      .expect(201);
    const gs = avec.body.affectations.find((a: { profil: string }) => a.profil === 'GS');
    expect(gs).toMatchObject({ derogation: MOTIF, enAttenteValidation: true, enVigueur: false });
    const signalees = await http().get('/api/v1/affectations-profils').set('Cookie', rf).expect(200);
    expect(signalees.body.map((a: { id: string }) => a.id)).toContain(gs.id);
    const refus = await http().post(`/api/v1/affectations-profils/${gs.id}/valider`).set('Cookie', rf).expect(400);
    expect(refus.body).toMatchObject({ code: 'VALIDATION', champ: 'motif' });
    const valide = await http()
      .post(`/api/v1/affectations-profils/${gs.id}/valider`)
      .set('Cookie', rf)
      .send({ motif: MOTIF_DOYEN })
      .expect(200);
    expect(valide.body.affectations.find((a: { profil: string }) => a.profil === 'GS')).toMatchObject({
      enAttenteValidation: false,
      enVigueur: true,
      motifValidation: MOTIF_DOYEN,
    });
  });

  it('un périmètre propre à l’affectation est refusé (422) : aucun service ne l’appliquerait', async () => {
    const r = await creer(ident('perimetre'), [{ profil: 'OSE', perimetre: { niveaux: ['L1'] } }]).expect(422);
    expect(r.body).toMatchObject({ code: 'REGLE_METIER', champ: 'perimetre' });
    const { compte } = (await creer(ident('perimetre.vide'))).body;
    await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'OSE', perimetre: { niveaux: ['L1'] } })
      .expect(422);
    await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'OSE', perimetre: null })
      .expect(201);
  });

  it('nul ne s’attribue un profil (409 PROPRE_COMPTE), quel que soit le mode', async () => {
    for (const [a, cookie] of [
      [app, adm],
      [stricte, admStricte],
    ] as const) {
      const r = await request(a.getHttpServer())
        .post(`/api/v1/utilisateurs/${admId}/affectations`)
        .set('Cookie', cookie)
        .send({ profil: 'GS', motif: MOTIF })
        .expect(409);
      expect(r.body.code).toBe('PROPRE_COMPTE');
    }
    const profils = await db.affectationRole.findMany({ where: { utilisateurId: admId, actif: true } });
    expect(profils.map((p) => p.profil)).toEqual(['ADM']);
  });

  it('critère 2 : cumul GS + RE sans motif refusé ; avec motif accepté et signalé à RF', async () => {
    const { compte } = (await creer(ident('gs.re'), [{ profil: 'GS' }])).body;
    const sans = await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'RE' })
      .expect(422);
    expect(sans.body).toMatchObject({ code: 'REGLE_METIER', champ: 'motif' });
    const avec = await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'RE', motif: MOTIF, valideDu: '2026-10-01', valideAu: '2027-09-30' })
      .expect(201);
    const re = avec.body.affectations.find((a: { profil: string }) => a.profil === 'RE');
    expect(re).toMatchObject({ derogation: MOTIF, enAttenteValidation: true, enVigueur: false });
    expect(avec.body.cumuls[0]).toMatchObject({ profils: ['GS', 'RE'], nature: 'SOUS_CONDITION' });
    const signalees = await http().get('/api/v1/affectations-profils').set('Cookie', rf).expect(200);
    expect(signalees.body.map((a: { id: string }) => a.id)).toContain(re.id);
  });

  it('dates de validité incohérentes refusées (400)', async () => {
    const { compte } = (await creer(ident('dates'))).body;
    await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'GS', valideDu: '2027-01-01', valideAu: '2026-01-01' })
      .expect(400);
  });

  it('profil composé « Agent CISI » sans choix (paramétrage par fichier) : tous ses profils, cumuls soumis au Doyen', async () => {
    const r = await creer(ident('cisi'), [{ profil: 'AGENT_CISI' }]).expect(201);
    const profils = r.body.compte.affectations.map(
      (a: { profil: string; enAttenteValidation: boolean; derogationDoyen: boolean }) => [
        a.profil,
        a.enAttenteValidation,
        a.derogationDoyen,
      ],
    );
    // OSE, OSN, RE et SJ sont pris dans un cumul incompatible (OSE + OSN, OSE + RE, OSN + RE, OSN + SJ).
    expect(profils).toEqual([
      ['GS', false, false],
      ['OSE', true, true],
      ['OSN', true, true],
      ['RE', true, true],
      ['SJ', true, true],
    ]);
  });

  it('RE en attente : sans effet à la connexion jusqu’à la validation de RF, qui ne valide pas son propre profil', async () => {
    const { compte, motDePasseProvisoire } = (await creer(ident('re.seul'), [{ profil: 'RE' }])).body;
    const refus = await http()
      .post('/api/v1/auth/connexion')
      .send({ identifiant: ident('re.seul'), motDePasse: motDePasseProvisoire })
      .expect(403);
    expect(refus.body.code).toBe('COMPTE_INACTIF');
    const re = compte.affectations[0];
    const valide = await http().post(`/api/v1/affectations-profils/${re.id}/valider`).set('Cookie', rf).expect(200);
    expect(valide.body.affectations[0]).toMatchObject({ enAttenteValidation: false, enVigueur: true });
    await http().post(`/api/v1/affectations-profils/${re.id}/valider`).set('Cookie', rf).expect(409);
    const cookie = await connecter(app, ident('re.seul'), motDePasseProvisoire);
    const moi = await http().get('/api/v1/moi').set('Cookie', cookie).expect(200);
    expect(moi.body.profils.map((p: { code: string }) => p.code)).toEqual(['RE']);
    // RF ne valide pas un profil qui lui est attribué.
    const propre = await db.affectationRole.create({ data: { utilisateurId: rfId, profil: 'SJ' } });
    await http().post(`/api/v1/affectations-profils/${propre.id}/valider`).set('Cookie', rf).expect(422);
    await db.affectationRole.delete({ where: { id: propre.id } });
  });

  it('retirer un profil le désactive (motif obligatoire), sans le supprimer', async () => {
    const { compte } = (await creer(ident('retrait'), [{ profil: 'GS' }])).body;
    const id = compte.affectations[0].id;
    await http().delete(`/api/v1/affectations-profils/${id}`).set('Cookie', adm).send({}).expect(400);
    const r = await http()
      .delete(`/api/v1/affectations-profils/${id}`)
      .set('Cookie', adm)
      .send({ motif: MOTIF })
      .expect(200);
    expect(r.body.affectations[0]).toMatchObject({ actif: false, enVigueur: false });
    await http().delete(`/api/v1/affectations-profils/${id}`).set('Cookie', adm).send({ motif: MOTIF }).expect(409);
    expect(await db.affectationRole.count({ where: { id } })).toBe(1);
  });

  it('critère 5 : un profil ajouté au fichier (TEST) est proposé et sa route répond, sans code ni migration', async () => {
    const cookie = await connecter(stricte, 'test.profil.fictif');
    const r = await request(stricte.getHttpServer()).get('/api/v1/habilitations').set('Cookie', cookie).expect(200);
    expect(r.body.modeSeparation).toBe('STRICTE');
    expect(r.body.profils.find((p: { code: string }) => p.code === 'TEST')).toMatchObject({
      libelle: 'Profil fictif de test',
      droits: [{ fonction: 'F-53', niveau: 'L', libelle: 'Gérer les rôles' }],
    });
    const { compte } = (await creer(ident('test'), [{ profil: 'TEST' }], stricte, admStricte).expect(201)).body;
    expect(compte.affectations[0]).toMatchObject({ profil: 'TEST', libelle: 'Profil fictif de test' });
    // Fichier réel : libellés bilingues, profils composés, incompatibilités et conditions.
    const h = await http().get('/api/v1/habilitations').set('Cookie', adm).expect(200);
    expect(h.body.modeSeparation).toBe('EQUIPE_REDUITE');
    expect(h.body.profils.find((p: { code: string }) => p.code === 'RE')).toMatchObject({
      libelleEn: 'Head of examinations',
      aValider: true,
    });
    expect(h.body.profilsComposes[0]).toMatchObject({ code: 'AGENT_CISI', profils: ['GS', 'OSE', 'OSN', 'RE', 'SJ'] });
    expect(h.body.incompatibilites).toContainEqual(['OSE', 'OSN']);
    // approbation_rf : TOUS → tout cumul incompatible attend le Doyen en équipe réduite ; aucun en STRICTE.
    expect(h.body.cumulsAValider).toEqual(h.body.incompatibilites);
    expect(r.body.cumulsAValider).toEqual([]);
  });
});

describe('É-20 rôles choisis de l’Agent CISI et dérogation du Doyen (F-53, RG-50, DA-64)', () => {
  const affecterCisi = (id: string, profils: unknown, cookie = adm) =>
    http()
      .post(`/api/v1/utilisateurs/${id}/affectations`)
      .set('Cookie', cookie)
      .send({ profil: 'AGENT_CISI', profils });
  const profilDe = (compte: { affectations: { profil: string }[] }, p: string) =>
    compte.affectations.find((a) => a.profil === p) as unknown as Record<string, unknown> & { id: string };

  // Compte créé par l'API, mot de passe provisoire déjà changé, connecté : ses profils passent par le garde.
  async function compteConnecte(nom: string, profils: string[]) {
    const r = await creer(ident(nom), [{ profil: 'AGENT_CISI', profils }]).expect(201);
    await db.utilisateur.update({ where: { id: r.body.compte.id }, data: { doitChangerMotDePasse: false } });
    const cookie = await connecter(app, ident(nom), r.body.motDePasseProvisoire);
    return { compte: r.body.compte, cookie };
  }

  it('seuls les profils cochés sont attribués ; le profil composé et le choix sont journalisés', async () => {
    const r = await creer(ident('cisi.choix'), [{ profil: 'AGENT_CISI', profils: ['SJ', 'GS'] }]).expect(201);
    const { compte } = r.body;
    // GS + SJ : cumul sous condition interne au profil composé, sans motif ; SJ attend RF (validation_affectation).
    expect(compte.affectations.map((a: { profil: string }) => a.profil)).toEqual(['GS', 'SJ']);
    expect(profilDe(compte, 'GS')).toMatchObject({ enAttenteValidation: false, derogationDoyen: false });
    expect(profilDe(compte, 'SJ')).toMatchObject({ enAttenteValidation: true, derogationDoyen: false });
    const journal = await db.journalAudit.findMany({
      where: { objetId: { in: compte.affectations.map((a: { id: string }) => a.id) }, action: 'PROFIL_ATTRIBUE' },
    });
    expect(journal).toHaveLength(2);
    for (const l of journal)
      expect(l.nouvelleValeur).toMatchObject({ compose: 'AGENT_CISI', profilsChoisis: ['GS', 'SJ'] });
    // Simple validation d'un profil RE ou SJ : motif du Doyen facultatif.
    const sj = profilDe(compte, 'SJ');
    const v = await http().post(`/api/v1/affectations-profils/${sj.id}/valider`).set('Cookie', rf).expect(200);
    expect(profilDe(v.body, 'SJ')).toMatchObject({ enVigueur: true, motifValidation: null });
  });

  it('choix invalide refusé (400) : vide, hors du profil composé, ou pour un profil simple ; rien n’est créé', async () => {
    for (const profils of [[], ['GS', 'ADM'], ['INCONNU']]) {
      const r = await creer(ident('cisi.invalide'), [{ profil: 'AGENT_CISI', profils }]).expect(400);
      expect(r.body).toMatchObject({ code: 'VALIDATION' });
      expect(r.body.champ).toMatch(/profils/);
    }
    const hors = await creer(ident('cisi.invalide'), [{ profil: 'AGENT_CISI', profils: ['GS', 'ADM'] }]).expect(400);
    expect(hors.body.message).toContain('Administrateur système');
    expect(hors.body.message).toContain('Agent de la cellule informatique');
    const simple = await creer(ident('cisi.invalide'), [{ profil: 'GS', profils: ['GS'] }]).expect(400);
    expect(simple.body).toMatchObject({ code: 'VALIDATION', champ: 'profils' });
    expect(await db.utilisateur.findUnique({ where: { identifiant: ident('cisi.invalide') } })).toBeNull();
    const { compte } = (await creer(ident('cisi.route'))).body;
    await affecterCisi(compte.id, ['OSE', 'RF']).expect(400);
  });

  it('paire incompatible : profils sans effet (403 au garde) jusqu’à la validation motivée du Doyen ; refus motivé', async () => {
    // GS, compatible avec les autres (GS + RE : condition interne au profil composé), prend effet tout de suite.
    const { compte, cookie } = await compteConnecte('cisi.paire', ['GS', 'OSE', 'OSN', 'RE']);
    expect(profilDe(compte, 'GS')).toMatchObject({
      enAttenteValidation: false,
      derogationDoyen: false,
      enVigueur: true,
    });
    for (const p of ['OSE', 'OSN', 'RE'])
      expect(profilDe(compte, p)).toMatchObject({ enAttenteValidation: true, derogationDoyen: true, enVigueur: false });
    const moi = await http().get('/api/v1/moi').set('Cookie', cookie).expect(200);
    expect(moi.body.profils.map((p: { code: string }) => p.code)).toEqual(['GS']);
    // Une route de chacun des trois profils, qu'aucun droit de GS n'ouvre : refusée par le garde tant que le Doyen
    // n'a pas validé.
    const routes = {
      OSE: `/api/v1/epreuves/${INCONNU}/copies`, // F-20 L (OSE, RE)
      OSN: `/api/v1/epreuves/${INCONNU}/notes`, // F-23 L (OSN seul)
      RE: `/api/v1/sessions/${INCONNU}/resultats/ue`, // F-30 L (RE, SJ, RF)
    };
    for (const route of Object.values(routes)) {
      const r = await http().get(route).set('Cookie', cookie).expect(403);
      expect(r.body.code).toBe('DROIT_INSUFFISANT');
    }
    // Validation sans motif : 400 ; refus sans motif : 400.
    const ose = profilDe(compte, 'OSE');
    const sansMotif = await http().post(`/api/v1/affectations-profils/${ose.id}/valider`).set('Cookie', rf).send({});
    expect(sansMotif.status).toBe(400);
    expect(sansMotif.body).toMatchObject({ code: 'VALIDATION', champ: 'motif' });
    expect(sansMotif.body.message).toContain('motif du Doyen');
    const osn = profilDe(compte, 'OSN');
    await http().post(`/api/v1/affectations-profils/${osn.id}/refuser`).set('Cookie', rf).send({}).expect(400);
    // Validation avec motif : OSE prend effet, OSN et RE restent refusés.
    const v = await http()
      .post(`/api/v1/affectations-profils/${ose.id}/valider`)
      .set('Cookie', rf)
      .send({ motif: MOTIF_DOYEN })
      .expect(200);
    expect(profilDe(v.body, 'OSE')).toMatchObject({ enVigueur: true, motifValidation: MOTIF_DOYEN });
    expect((await http().get(routes.OSE).set('Cookie', cookie)).status).not.toBe(403);
    await http().get(routes.OSN).set('Cookie', cookie).expect(403);
    await http().get(routes.RE).set('Cookie', cookie).expect(403);
    const ligne = await db.journalAudit.findFirstOrThrow({ where: { objetId: ose.id, action: 'PROFIL_VALIDE' } });
    expect(ligne).toMatchObject({ motif: MOTIF_DOYEN, nouvelleValeur: { profil: 'OSE', derogationDoyen: true } });
    // Refus motivé : OSN désactivé (jamais effacé), journalisé ; plus de décision possible ensuite.
    const refus = await http()
      .post(`/api/v1/affectations-profils/${osn.id}/refuser`)
      .set('Cookie', rf)
      .send({ motif: MOTIF_DOYEN })
      .expect(200);
    expect(profilDe(refus.body, 'OSN')).toMatchObject({ actif: false, enAttenteValidation: false, enVigueur: false });
    expect(await db.affectationRole.count({ where: { id: osn.id } })).toBe(1);
    expect(await db.journalAudit.findFirst({ where: { objetId: osn.id, action: 'PROFIL_REFUSE' } })).toMatchObject({
      motif: MOTIF_DOYEN,
    });
    // 10.3-a : l'historique du compte (GET /journal?compte=) montre les décisions du Doyen sur ses profils.
    const historique = await http()
      .get(`/api/v1/journal?compte=${compte.id}&taille=100`)
      .set('Cookie', adm)
      .expect(200);
    const lignes = historique.body.elements as { action: string; objet: string; objetId: string; motif: string }[];
    expect(lignes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: 'COMPTE_CREE', objet: 'Utilisateur', objetId: compte.id }),
        expect.objectContaining({ action: 'PROFIL_VALIDE', objetId: ose.id, motif: MOTIF_DOYEN }),
        expect.objectContaining({ action: 'PROFIL_REFUSE', objetId: osn.id, motif: MOTIF_DOYEN }),
      ]),
    );
    await http()
      .post(`/api/v1/affectations-profils/${osn.id}/refuser`)
      .set('Cookie', rf)
      .send({ motif: MOTIF_DOYEN })
      .expect(409);
    await http()
      .post(`/api/v1/affectations-profils/${osn.id}/valider`)
      .set('Cookie', rf)
      .send({ motif: MOTIF_DOYEN })
      .expect(409);
    // RE validé à son tour : sa route répond.
    await http()
      .post(`/api/v1/affectations-profils/${profilDe(compte, 'RE').id}/valider`)
      .set('Cookie', rf)
      .send({ motif: MOTIF_DOYEN })
      .expect(200);
    expect((await http().get(routes.RE).set('Cookie', cookie)).status).not.toBe(403);
    const signalees = await http().get('/api/v1/affectations-profils').set('Cookie', rf).expect(200);
    const restants = signalees.body.filter((a: { utilisateur: { id: string } }) => a.utilisateur.id === compte.id);
    expect(restants.every((a: { enAttenteValidation: boolean }) => !a.enAttenteValidation)).toBe(true);
  });

  it('quatre yeux : ni celui qui a attribué le profil, ni son titulaire ne le valident ou ne le refusent', async () => {
    // L'administrateur qui détient aussi RF attribue : il ne peut ni valider ni refuser ce qu'il a attribué.
    const r = await creer(ident('cisi.quatre'), [{ profil: 'AGENT_CISI', profils: ['OSE', 'OSN'] }], app, admRf).expect(
      201,
    );
    const ose = profilDe(r.body.compte, 'OSE');
    for (const action of ['valider', 'refuser']) {
      const refus = await http()
        .post(`/api/v1/affectations-profils/${ose.id}/${action}`)
        .set('Cookie', admRf)
        .send({ motif: MOTIF_DOYEN })
        .expect(422);
      expect(refus.body.code).toBe('REGLE_METIER');
    }
    await http()
      .post(`/api/v1/affectations-profils/${ose.id}/valider`)
      .set('Cookie', rf)
      .send({ motif: MOTIF_DOYEN })
      .expect(200);
    // Son propre profil : ni validé ni refusé par RF (422).
    const propre = await db.affectationRole.create({ data: { utilisateurId: rfId, profil: 'SJ' } });
    try {
      const r2 = await http()
        .post(`/api/v1/affectations-profils/${propre.id}/refuser`)
        .set('Cookie', rf)
        .send({ motif: MOTIF_DOYEN })
        .expect(422);
      expect(r2.body.message).toBe('Vous ne pouvez pas refuser un profil qui vous est attribué.');
    } finally {
      await db.affectationRole.delete({ where: { id: propre.id } });
    }
  });

  it('habilitations : l’administrateur (F-53 E sans V) ne valide ni ne refuse (403) ; le Doyen (F-53 V) le peut', async () => {
    const { compte } = (await creer(ident('cisi.droits'), [{ profil: 'AGENT_CISI', profils: ['OSE', 'OSN'] }])).body;
    const ose = profilDe(compte, 'OSE');
    for (const action of ['valider', 'refuser']) {
      const r = await http()
        .post(`/api/v1/affectations-profils/${ose.id}/${action}`)
        .set('Cookie', adm)
        .send({ motif: MOTIF_DOYEN })
        .expect(403);
      expect(r.body.code).toBe('DROIT_INSUFFISANT');
    }
    await http()
      .post(`/api/v1/affectations-profils/${ose.id}/refuser`)
      .set('Cookie', rf)
      .send({ motif: MOTIF_DOYEN })
      .expect(200);
    // Le Doyen ne crée ni n'attribue de profil (F-53 E).
    await affecterCisi(compte.id, ['GS'], rf).expect(403);
  });

  it('mode STRICTE inchangé : choix sans cumul incompatible accepté, cumul incompatible refusé (409)', async () => {
    const ok = await creer(
      ident('cisi.strict.ok'),
      [{ profil: 'AGENT_CISI', profils: ['GS', 'SJ'] }],
      stricte,
      admStricte,
    );
    expect(ok.status).toBe(201);
    expect(profilDe(ok.body.compte, 'GS')).toMatchObject({ enVigueur: true, derogationDoyen: false });
    const refus = await creer(
      ident('cisi.strict.ko'),
      [{ profil: 'AGENT_CISI', profils: ['OSE', 'OSN'] }],
      stricte,
      admStricte,
    ).expect(409);
    expect(refus.body.code).toBe('PROFILS_INCOMPATIBLES');
  });
});

describe('É-20 accès et journal', () => {
  it('critère 3 : l’administrateur n’ouvre aucun écran des notes ni des étudiants (403 côté serveur)', async () => {
    for (const route of ['/api/v1/autorisations?semestre=1', '/api/v1/etudiants', '/api/v1/moratoires']) {
      const r = await http().get(route).set('Cookie', adm).expect(403);
      expect(r.body.code).toBe('DROIT_INSUFFISANT');
    }
  });

  it('critère 4 : le journal n’est exposé qu’en lecture', async () => {
    await http().get('/api/v1/journal').set('Cookie', adm).expect(200);
    for (const methode of ['post', 'patch', 'put', 'delete'] as const)
      await http()[methode]('/api/v1/journal').set('Cookie', adm).send({}).expect(404);
  });
});

describe('É-20 cycle de vie du compte (RG-46)', () => {
  it('critère 6 : désactiver ferme les sessions ; activer rend les profils encore valides', async () => {
    const { compte, motDePasseProvisoire } = (await creer(ident('cycle'), [{ profil: 'GS' }])).body;
    const cookie = await connecter(app, ident('cycle'), motDePasseProvisoire);
    await http().post(`/api/v1/utilisateurs/${compte.id}/desactiver`).set('Cookie', adm).send({}).expect(400);
    const d = await http()
      .post(`/api/v1/utilisateurs/${compte.id}/desactiver`)
      .set('Cookie', adm)
      .send({ motif: MOTIF, version: compte.version })
      .expect(200);
    expect(d.body).toMatchObject({ statut: 'DESACTIVE', statutMotif: MOTIF });
    await http().get('/api/v1/moi').set('Cookie', cookie).expect(401);
    const refus = await http()
      .post('/api/v1/auth/connexion')
      .send({ identifiant: ident('cycle'), motDePasse: motDePasseProvisoire })
      .expect(403);
    expect(refus.body.code).toBe('COMPTE_INACTIF');
    await http()
      .post(`/api/v1/utilisateurs/${compte.id}/desactiver`)
      .set('Cookie', adm)
      .send({ motif: MOTIF })
      .expect(409);
    await http()
      .post(`/api/v1/utilisateurs/${compte.id}/activer`)
      .set('Cookie', adm)
      .send({ motif: MOTIF })
      .expect(200);
    const nouveau = await connecter(app, ident('cycle'), motDePasseProvisoire);
    const moi = await http().get('/api/v1/moi').set('Cookie', nouveau).expect(200);
    expect(moi.body.profils.map((p: { code: string }) => p.code)).toEqual(['GS']);
    const actions = (await db.journalAudit.findMany({ where: { objetId: compte.id } })).map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['COMPTE_DESACTIVE', 'COMPTE_ACTIVE']));
  });

  it('critère 7 : un compte jamais utilisé est effacé de la base avec ses profils', async () => {
    const { compte } = (await creer(ident('jamais'), [{ profil: 'GS' }])).body;
    const mauvais = await http()
      .delete(`/api/v1/utilisateurs/${compte.id}`)
      .set('Cookie', adm)
      .send({ motif: MOTIF, confirmationIdentifiant: 'autre.identifiant' })
      .expect(422);
    expect(mauvais.body.champ).toBe('confirmationIdentifiant');
    const r = await http()
      .delete(`/api/v1/utilisateurs/${compte.id}`)
      .set('Cookie', adm)
      .send({ motif: MOTIF, confirmationIdentifiant: ident('jamais') })
      .expect(200);
    expect(r.body).toEqual({ effacement: 'PHYSIQUE' });
    expect(await db.utilisateur.findUnique({ where: { id: compte.id } })).toBeNull();
    expect(await db.affectationRole.count({ where: { utilisateurId: compte.id } })).toBe(0);
    expect((await db.journalAudit.findFirst({ where: { objetId: compte.id, action: 'COMPTE_EFFACE' } }))?.motif).toBe(
      MOTIF,
    );
  });

  it('critère 7 : un compte déjà utilisé est marqué SUPPRIME, courriel et téléphone effacés, identifiant jamais réutilisé', async () => {
    const { compte, motDePasseProvisoire } = (await creer(ident('servi'), [{ profil: 'GS' }])).body;
    await connecter(app, ident('servi'), motDePasseProvisoire);
    const detail = await http().get(`/api/v1/utilisateurs/${compte.id}`).set('Cookie', adm).expect(200);
    expect(detail.body.jamaisUtilise).toBe(false);
    const r = await http()
      .delete(`/api/v1/utilisateurs/${compte.id}`)
      .set('Cookie', adm)
      .send({ motif: MOTIF, confirmationIdentifiant: ident('servi') })
      .expect(200);
    expect(r.body).toEqual({ effacement: 'LOGIQUE' });
    const u = await db.utilisateur.findUniqueOrThrow({ where: { id: compte.id }, include: { roles: true } });
    expect(u).toMatchObject({ statut: 'SUPPRIME', courriel: null, telephone: null, nom: 'NGONO' });
    expect(u.roles.every((x) => !x.actif && x.valideAu !== null)).toBe(true);
    const liste = await http()
      .get(`/api/v1/utilisateurs?q=${ident('servi')}`)
      .set('Cookie', adm)
      .expect(200);
    expect(liste.body).toEqual([]);
    const supprimes = await http()
      .get(`/api/v1/utilisateurs?q=${ident('servi')}&statut=SUPPRIME`)
      .set('Cookie', adm)
      .expect(200);
    expect(supprimes.body).toHaveLength(1);
    expect((await creer(ident('servi')).expect(409)).body.code).toBe('IDENTIFIANT_DEJA_UTILISE');
    await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'GS' })
      .expect(409);
    await http().post(`/api/v1/utilisateurs/${compte.id}/mot-de-passe`).set('Cookie', adm).expect(409);
    await http()
      .patch(`/api/v1/utilisateurs/${compte.id}`)
      .set('Cookie', adm)
      .send({ nom: 'X', version: u.version })
      .expect(409);
    await http()
      .delete(`/api/v1/utilisateurs/${compte.id}`)
      .set('Cookie', adm)
      .send({ motif: MOTIF, confirmationIdentifiant: ident('servi') })
      .expect(409);
  });

  it('critère 8 : ni son propre compte, ni le dernier administrateur actif', async () => {
    const propre = await http()
      .post(`/api/v1/utilisateurs/${admId}/desactiver`)
      .set('Cookie', adm)
      .send({ motif: MOTIF })
      .expect(409);
    expect(propre.body.code).toBe('PROPRE_COMPTE');
    await http()
      .delete(`/api/v1/utilisateurs/${admId}`)
      .set('Cookie', adm)
      .send({ motif: MOTIF, confirmationIdentifiant: 'test.adm.comptes' })
      .expect(409);
    // Seul administrateur actif : les autres comptes administrateurs sont mis de côté le temps du test.
    const autres = (
      await db.utilisateur.findMany({
        where: { statut: 'ACTIF', id: { not: admId }, roles: { some: { profil: 'ADM', actif: true } } },
      })
    ).map((u) => u.id);
    await db.utilisateur.updateMany({ where: { id: { in: autres } }, data: { statut: 'DESACTIVE' } });
    try {
      const moi = await http().get(`/api/v1/utilisateurs/${admId}`).set('Cookie', adm).expect(200);
      expect(moi.body).toMatchObject({ proprecompte: true, dernierAdministrateur: true });
      const role = moi.body.affectations.find((a: { profil: string; actif: boolean }) => a.profil === 'ADM' && a.actif);
      const r = await http()
        .delete(`/api/v1/affectations-profils/${role.id}`)
        .set('Cookie', adm)
        .send({ motif: MOTIF })
        .expect(409);
      expect(r.body.code).toBe('DERNIER_ADMINISTRATEUR');
    } finally {
      await db.utilisateur.updateMany({ where: { id: { in: autres } }, data: { statut: 'ACTIF' } });
    }
  });
});
