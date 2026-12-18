// É-20 comptes et profils (I1-04 ; F-52, F-53 ; RG-46, RG-50) : critères d'acceptation 1 à 8, validation des
// profils RE et SJ par RF, mot de passe provisoire, déblocage, concurrence. Les profils viennent du fichier des
// habilitations ; le mode STRICTE et le profil fictif TEST sont essayés sur une copie modifiée du fichier.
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
let admId = '';
let rfId = '';
const http = () => request(app.getHttpServer());
// Identifiants uniques à chaque exécution : la base de test garde les comptes supprimés (identifiant jamais réattribué).
const suffixe = Date.now().toString(36);
const ident = (nom: string) => `${nom}.${suffixe}`;
const MOTIF = 'Décision du chef de la cellule informatique';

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
  adm = await connecter(app, 'test.adm.comptes');
  rf = await connecter(app, 'test.rf.comptes');
  admStricte = await connecter(stricte, 'test.adm.comptes');
}, 60_000);
afterAll(async () => {
  await app.close();
  await stricte.close();
  await db.$disconnect();
});

function creer(
  identifiant: string,
  profils: Record<string, unknown>[] = [],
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

  it('équipe réduite (mode du fichier) : cumul incompatible permis, journalisé et signalé au responsable de la faculté', async () => {
    const r = await creer(ident('ose.osn'), [{ profil: 'OSE' }, { profil: 'OSN' }]).expect(201);
    expect(r.body.compte.cumuls).toEqual([{ profils: ['OSE', 'OSN'], nature: 'INCOMPATIBLE', condition: null }]);
    const lignes = await db.journalAudit.findMany({ where: { objetId: r.body.compte.id, action: 'CUMUL_SIGNALE' } });
    expect(lignes).toHaveLength(1);
    const signalees = await http().get('/api/v1/affectations-profils').set('Cookie', rf).expect(200);
    expect(
      signalees.body.filter((a: { utilisateur: { id: string } }) => a.utilisateur.id === r.body.compte.id),
    ).toHaveLength(2);
  });

  it('équipe réduite : un profil métier cumulé avec ADM exige un motif et reste sans effet jusqu’à la validation de RF', async () => {
    const { compte } = (await creer(ident('adm.gs'), [{ profil: 'ADM' }])).body;
    const sans = await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'GS' })
      .expect(422);
    expect(sans.body).toMatchObject({ code: 'REGLE_METIER', champ: 'motif' });
    const avec = await http()
      .post(`/api/v1/utilisateurs/${compte.id}/affectations`)
      .set('Cookie', adm)
      .send({ profil: 'GS', motif: MOTIF })
      .expect(201);
    const gs = avec.body.affectations.find((a: { profil: string }) => a.profil === 'GS');
    expect(gs).toMatchObject({ derogation: MOTIF, enAttenteValidation: true, enVigueur: false });
    const signalees = await http().get('/api/v1/affectations-profils').set('Cookie', rf).expect(200);
    expect(signalees.body.map((a: { id: string }) => a.id)).toContain(gs.id);
    const valide = await http().post(`/api/v1/affectations-profils/${gs.id}/valider`).set('Cookie', rf).expect(200);
    expect(valide.body.affectations.find((a: { profil: string }) => a.profil === 'GS')).toMatchObject({
      enAttenteValidation: false,
      enVigueur: true,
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

  it('profil composé « Agent CISI » attribué en une fois ; RE et SJ attendent la validation de RF', async () => {
    const r = await creer(ident('cisi'), [{ profil: 'AGENT_CISI' }]).expect(201);
    const profils = r.body.compte.affectations.map((a: { profil: string; enAttenteValidation: boolean }) => [
      a.profil,
      a.enAttenteValidation,
    ]);
    expect(profils).toEqual([
      ['GS', false],
      ['OSE', false],
      ['OSN', false],
      ['RE', true],
      ['SJ', true],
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
