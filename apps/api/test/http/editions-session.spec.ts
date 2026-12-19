// Listes de contrôle de la session (I2-09 ; RG-31, RG-53 ; É-10 critères 4 et 11, É-12) et aperçu rendu de
// l'établissement (I1-05 ; É-21 critères 1, 2, 4, 9, 10). Le travailleur des tâches reste arrêté : chaque document
// est produit en appelant le service des éditions. L'impression passe par un NavigateurPdf observé : le HTML et le
// pied de chaque document sont inspectés ; le PDF est réel si Chromium est installé, factice sinon.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { ApercuRequeteSchema } from '@fseg/contrats';
import type { Etablissement, PrismaClient } from '../../src/generated/prisma/client.js';
import { ApercuService } from '../../src/editions/apercu.service.js';
import { EditionsService } from '../../src/editions/editions.service.js';
import { chromiumDisponible, NavigateurPdf, type OptionsImpression } from '../../src/editions/navigateur.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

const AVEC_CHROMIUM = chromiumDisponible();
// Impression réelle par Chromium : quelques secondes par document.
const cas = (nom: string, f: () => Promise<void>) => it(nom, f, 60_000);
if (!AVEC_CHROMIUM) console.warn('Chromium absent : PDF factices, rendu PNG de l’aperçu non vérifié.');

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
let editions: EditionsService;
const stockage = mkdtempSync(join(tmpdir(), 'fseg-editions-session-'));
const c: Record<string, string> = {};
const ids: Record<string, string> = {};
let dernier: { html: string; pied: string } = { html: '', pied: '' };
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;
const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);
const put = (chemin: string, compte: string, corps: object) =>
  http().put(api(chemin)).set('Cookie', c[compte]!).send(corps);

const COMPTES: Record<string, string[]> = {
  ose: ['OSE'],
  osn: ['OSN'],
  re: ['RE'],
  re2: ['RE'],
  gs: ['GS'],
  agent: ['OSE', 'OSN'],
  cisi: ['GS', 'OSE', 'OSN', 'RE'],
  ens: ['ENS'],
  ens2: ['ENS'],
};

let epreuve = '';
let matiereMa1 = '';
let ancienne: Etablissement;

const binaire = (res: request.Response, fin: (e: Error | null, corps?: Buffer) => void) => {
  const morceaux: Buffer[] = [];
  res.on('data', (m: Buffer) => morceaux.push(m));
  res.on('end', () => fin(null, Buffer.concat(morceaux)));
};
const telecharger = (editionId: string, compte: string) =>
  get(`/editions/${editionId}/fichier`, compte).buffer(true).parse(binaire);

// Produit le document comme le ferait la tâche différée ; renvoie le HTML et le pied imprimés.
async function produire(editionId: string): Promise<{ html: string; pied: string }> {
  dernier = { html: '', pied: '' };
  await editions.produire(editionId, async () => undefined);
  return dernier;
}

async function copie(numero: string): Promise<string> {
  return (await db.copie.findFirstOrThrow({ where: { epreuveId: epreuve, numeroAnonymat: numero, annulee: false } }))
    .id;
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
  let auteur = '';
  for (const [nom, profils] of Object.entries(COMPTES)) {
    ids[nom] = await preparerCompte(db, `es.${nom}`, { profils });
    auteur ||= ids[nom];
    c[nom] = await connecter(app, `es.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  ancienne = await db.etablissement.findFirstOrThrow({ where: { enVigueur: true } });

  await post('/programmes/generer', 'gs', { annee: jeu.anneeId }).expect(200);
  const s = await post('/sessions', 're', { anneeId: jeu.anneeId, semestre: 1 }).expect(201);
  const epreuves = (await get(`/sessions/${s.body.id}/epreuves`, 're').expect(200)).body as {
    id: string;
    codeMatiere: string;
  }[];
  epreuve = epreuves.find((e) => e.codeMatiere === 'MA1')!.id;
  matiereMa1 = (await db.epreuve.findUniqueOrThrow({ where: { id: epreuve } })).matiereId;

  // Enseignants affectés à MA1 (RG-40) : responsable (compte ENS) et chargé de TD.
  await db.enseignant.updateMany({ where: { utilisateurId: ids.ens }, data: { utilisateurId: null } }); // exécution précédente
  const responsable = await db.enseignant.create({
    data: { code: `ES-${jeu.libelle}-R`, nom: 'RESPONSABLE', prenoms: 'Essai', utilisateurId: ids.ens },
  });
  const charge = await db.enseignant.create({ data: { code: `ES-${jeu.libelle}-T`, nom: 'CHARGE', prenoms: 'Td' } });
  for (const [e, role] of [
    [responsable.id, 'RESPONSABLE'],
    [charge.id, 'CHARGE_TD'],
  ] as const)
    await db.affectationEnseignement.create({
      data: {
        matiereId: matiereMa1,
        enseignantId: e,
        role,
        dateDebut: new Date('2001-10-01'),
        statut: 'VALIDEE',
        creeParId: auteur,
      },
    });
}, 120_000);

afterAll(async () => {
  // Version de l'établissement d'origine remise en vigueur (les autres suites lisent son numéro).
  await db.etablissement.updateMany({ where: { enVigueur: true }, data: { enVigueur: false } });
  await db.etablissement.update({ where: { id: ancienne.id }, data: { enVigueur: true } });
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
  rmSync(stockage, { recursive: true, force: true });
});

describe('I2-09 catalogue et droits des listes de contrôle', () => {
  cas('chaque opérateur voit sa liste ; la liste des anonymats exige F-20 V (RE seulement)', async () => {
    const types = async (compte: string) =>
      ((await get('/editions/catalogue', compte).expect(200)).body as { type: string }[]).map((e) => e.type);
    expect(await types('ose')).toEqual(['NOTES_TD']);
    expect(await types('osn')).toEqual(['LISTE_NOTES_ANONYMAT']);
    const re = (await get('/editions/catalogue', 're').expect(200)).body as {
      type: string;
      confidentiel: boolean;
      definitiveImposee: boolean;
      formats: string[];
    }[];
    expect(re.map((e) => e.type)).toEqual(expect.arrayContaining(['LISTE_ANONYMATS', 'LISTE_NOTES_ANONYMAT']));
    expect(re.map((e) => e.type)).not.toContain('NOTES_TD');
    expect(re.find((e) => e.type === 'LISTE_ANONYMATS')).toMatchObject({
      confidentiel: true,
      definitiveImposee: true,
      formats: ['pdf'],
    });
  });

  cas(
    'demandes refusées : droit manquant (403), paramètre invalide (400), objet inconnu (404), Excel (422)',
    async () => {
      let r = await post('/editions', 'ose', { type: 'LISTE_ANONYMATS', parametres: { epreuve } }).expect(403);
      expect(r.body).toMatchObject({ code: 'DROIT_INSUFFISANT' });
      await post('/editions', 'gs', { type: 'NOTES_TD', parametres: { matiere: matiereMa1 } }).expect(403);
      await post('/editions', 'ose', { type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuve } }).expect(403);
      r = await post('/editions', 're', { type: 'LISTE_ANONYMATS', parametres: { epreuve: 'x' } }).expect(400);
      expect(r.body.champ).toBe('parametres.epreuve');
      const inconnu = '00000000-0000-4000-8000-000000000000';
      await post('/editions', 're', { type: 'LISTE_ANONYMATS', parametres: { epreuve: inconnu } }).expect(404);
      await post('/editions', 'ose', { type: 'NOTES_TD', parametres: { matiere: inconnu } }).expect(404);
      await post('/editions', 'osn', { type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuve }, format: 'xlsx' }).expect(
        422,
      );
    },
  );
});

describe('I2-04 et I2-06 : listes imprimées en fin de saisie (RG-53, RG-31, DA-42)', () => {
  let listeEnTetes = '';

  cas(
    'en-têtes saisis puis « Terminer la saisie » : clôture et commande de la liste E-05 dans la même transaction',
    async () => {
      await post(`/epreuves/${epreuve}/copies`, 'ose', {
        numeroAnonymat: '0401',
        matricule: jeu.e.E1.matricule,
      }).expect(201);
      await post(`/epreuves/${epreuve}/copies`, 'ose', {
        numeroAnonymat: '0402',
        matricule: jeu.e.E2.matricule,
      }).expect(201);
      await post(`/epreuves/${epreuve}/copies`, 'ose', { numeroAnonymat: '0403', matricule: jeu.inconnu }).expect(201);
      await post(`/epreuves/${epreuve}/copies`, 'agent', {
        numeroAnonymat: '0404',
        matricule: jeu.e.E7.matricule,
      }).expect(201);
      // RG-56 : nombre de présents saisi et égal au nombre de copies avant la fin de saisie.
      await put(`/epreuves/${epreuve}/presents`, 'ose', { nombre: 4, reference: 'EM-0401' }).expect(200);
      const t = await post(`/epreuves/${epreuve}/terminer-en-tetes`, 'ose').expect(200);
      expect(t.body.enTetesTermines).not.toBeNull();
      expect(t.body.listesControle.notes).toBeNull();
      expect(t.body.listesControle.enTetes).toMatchObject({ fichierDisponible: false, reference: null });
      listeEnTetes = t.body.listesControle.enTetes.editionId;
      const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: listeEnTetes } });
      expect(doc).toMatchObject({ type: 'LISTE_ANONYMATS', definitif: true, editeParId: ids.ose });
      expect(doc.parametres).toEqual({ epreuve });
      expect(doc.tacheId).toBeTruthy();
    },
  );

  cas('critère 4 : liste confidentielle, cartouche complet, saisi par, fin de saisie, référence CTL', async () => {
    const { html, pied } = await produire(listeEnTetes);
    expect(html).toContain('LISTE DE CONTRÔLE DES ANONYMATS');
    expect(html).toContain('CONFIDENTIEL — Responsable des examens');
    for (const e of [jeu.e.E1, jeu.e.E2, jeu.e.E7]) expect(html).toContain(e.noms);
    expect(html).toContain(jeu.inconnu);
    expect(html).toContain('Matricule inconnu');
    expect(html).toContain('Composé sans autorisation');
    for (const attendu of [
      `Année académique :</span> ${jeu.libelle}`,
      'Semestre :</span> 1',
      'Session :</span> Normale',
      'Cycle :',
      'Niveau :',
      'Spécialité :',
      'UE de rattachement :</span> UE1A — UE UE1A (6 crédits)',
      'Matière :</span> MA1 — Matière MA1 (3 crédits)',
      'Enseignant responsable :</span> RESPONSABLE Essai',
      'Saisi par :</span> Test ES.OSE, Test ES.AGENT',
      'Fin de saisie :</span> ',
      'Nombre de lignes : 4',
      'Présents : 4 — copies : 4 — écart : 0', // RG-56
    ])
      expect(html).toContain(attendu);
    expect(html).not.toContain('class="filigrane"'); // toujours définitive
    expect(html).not.toContain('Réimpression');
    const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: listeEnTetes } });
    expect(doc.reference).toMatch(/^[A-Z0-9-]+-CTL-\d{4}-\d{4}$/);
    expect(pied).toContain(`Réf. ${doc.reference}`);
  });

  cas(
    'É-10 critère 1 : l’opérateur des en-têtes, auteur de la liste, ne la télécharge pas (F-20 V) ; RE oui, journalisé',
    async () => {
      const meta = await get(`/editions/${listeEnTetes}`, 'ose').expect(200);
      expect(meta.body).toMatchObject({ type: 'LISTE_ANONYMATS', statut: 'DEFINITIVE', fichierDisponible: true });
      expect(JSON.stringify(meta.body)).not.toContain(jeu.e.E1.noms);
      const refus = await telecharger(listeEnTetes, 'ose');
      expect(refus.status).toBe(403);
      await get(`/editions/${listeEnTetes}/fichier`, 'osn').expect(403);
      const f = await telecharger(listeEnTetes, 're');
      expect(f.status).toBe(200);
      expect((f.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
      const vue = await get(`/epreuves/${epreuve}`, 're').expect(200);
      expect(vue.body.listesControle.enTetes).toMatchObject({ editionId: listeEnTetes, fichierDisponible: true });
      const journal = await db.journalAudit.findFirst({
        where: { action: 'CORRESPONDANCE_CONSULTEE', objetId: epreuve, utilisateurId: ids.re },
      });
      expect(journal).not.toBeNull();
    },
  );

  cas(
    'séparation : qui a saisi une note ne voit pas la correspondance ; qui l’a vue ne lit pas les notes',
    async () => {
      await put(`/copies/${await copie('0404')}/note`, 'cisi', { note: '9', version: 0 }).expect(200);
      let r = await post('/editions', 'cisi', { type: 'LISTE_ANONYMATS', parametres: { epreuve } }).expect(403);
      expect(r.body.code).toBe('SEPARATION_ANONYMAT');
      // RE a téléchargé la correspondance : il ne peut plus éditer la liste des notes de l'épreuve.
      r = await post('/editions', 're', { type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuve } }).expect(403);
      expect(r.body.code).toBe('SEPARATION_ANONYMAT');
      // L'agent a saisi un en-tête : pas de liste des notes.
      r = await post('/editions', 'agent', { type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuve } }).expect(403);
      expect(r.body.code).toBe('SEPARATION_ANONYMAT');
    },
  );

  cas('réimpression par RE : « Réimpression n° 1 », journalisée', async () => {
    const { editionId } = (
      await post('/editions', 're', { type: 'LISTE_ANONYMATS', parametres: { epreuve } }).expect(202)
    ).body;
    const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: editionId } });
    expect(doc).toMatchObject({ definitif: true, parametres: { epreuve, reimpression: 1 } });
    expect((await produire(editionId)).html).toContain('Réimpression n° 1');
    const journal = await db.journalAudit.findFirst({
      where: { action: 'EDITION_REIMPRESSION', objetId: epreuve },
      orderBy: { id: 'desc' },
    });
    expect(journal?.nouvelleValeur).toEqual({ type: 'LISTE_ANONYMATS', reimpression: 1 });
  });

  cas(
    'notes saisies puis « Terminer la saisie » : liste E-06 sans aucune identité, téléchargée par l’opérateur',
    async () => {
      await put(`/copies/${await copie('0401')}/note`, 'osn', { note: '12,5', version: 0 }).expect(200);
      await put(`/copies/${await copie('0402')}/note`, 'osn', { absent: true, version: 0 }).expect(200);
      await put(`/copies/${await copie('0404')}/note`, 'osn', {
        note: '11',
        version: 1,
        motif: 'Écart fiche de report n° FR-1',
      }).expect(200);
      const t = await post(`/epreuves/${epreuve}/terminer-notes`, 'osn').expect(200);
      const id = t.body.listesControle.notes.editionId as string;
      const { html } = await produire(id);
      expect(html).toContain('LISTE DE CONTRÔLE DES NOTES PAR ANONYMAT');
      for (const e of Object.values(jeu.e)) {
        expect(html).not.toContain(e.matricule);
        expect(html).not.toContain(e.noms);
      }
      expect(html).not.toContain(jeu.inconnu);
      expect(html).not.toContain('class="mentions"');
      for (const attendu of ['12,50', 'Absent', 'Sans note', 'Corrigée (version 2)', 'Nombre de lignes : 4'])
        expect(html).toContain(attendu);
      expect(html).toContain('Saisi par :</span> Test ES.OSN'); // dernière version de chaque note
      const f = await telecharger(id, 'osn');
      expect(f.status).toBe(200);
      // Second RE, qui n'a pas vu la correspondance : liste des notes par F-25 V, réimpression n° 1.
      const r2 = await post('/editions', 're2', { type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuve } }).expect(202);
      expect((await produire(r2.body.editionId)).html).toContain('Réimpression n° 1');
      // Le compte qui a saisi un en-tête ne télécharge pas la liste des notes avant la levée.
      expect((await telecharger(id, 'agent')).status).toBe(403);
    },
  );
});

describe('I2-09 notes de TD (E-04)', () => {
  cas(
    'liste par matière : inscrits au programme, dernière version, enseignants, signature de l’enseignant',
    async () => {
      for (const [e, v, pp, cc] of [
        [jeu.e.E1, 1, '6', '8'],
        [jeu.e.E1, 2, '7', '9.5'],
        [jeu.e.E7, 1, '5', '6'],
      ] as const)
        await db.noteTd.create({
          data: {
            inscriptionId: e.inscriptionId,
            matiereId: matiereMa1,
            version: v,
            presenceParticipation: pp,
            controleContinu: cc,
            total: String(Number(pp) + Number(cc)),
            motif: v > 1 ? 'Correction' : null,
            auteurId: ids.ose!,
          },
        });
      const { editionId } = (
        await post('/editions', 'ose', { type: 'NOTES_TD', parametres: { matiere: matiereMa1 }, langue: 'fr' }).expect(
          202,
        )
      ).body;
      const { html } = await produire(editionId);
      expect(html).toContain('LISTE DES NOTES DE TRAVAUX DIRIGÉS');
      expect(html).toContain(jeu.e.E2.noms); // au programme, sans note
      expect(html).not.toContain(jeu.e.E4.matricule); // L3 : autre maquette
      for (const attendu of [
        '7,00',
        '9,50',
        '16,50',
        'Chargé(s) de TD :</span> CHARGE Td',
        'Saisi par :</span> Test ES.OSE',
        'class="signatures"',
        'L&#39;enseignant responsable',
        'Notes saisies : 2',
      ])
        expect(html).toContain(attendu);
      expect(html).not.toContain('8,00'); // version 1 remplacée
      const doc = await db.documentEdite.findUniqueOrThrow({ where: { id: editionId } });
      expect(doc.reference).toMatch(/-CTL-/);
      // Réédition : réimpression n° 1 ; anglais : libellés anglais.
      const en = (
        await post('/editions', 'ose', { type: 'NOTES_TD', parametres: { matiere: matiereMa1 }, langue: 'en' }).expect(
          202,
        )
      ).body;
      const anglais = (await produire(en.editionId)).html;
      expect(anglais).toContain('LIST OF TUTORIAL MARKS');
      expect(anglais).toContain('Reprint no. 1');
      expect(anglais).toContain('7.00');
      // Périmètre de l'enseignant (F-19 L) : sa matière seulement.
      expect((await telecharger(editionId, 'ens')).status).toBe(200);
      expect((await telecharger(editionId, 'ens2')).status).toBe(403);
    },
  );
});

describe('I1-05 : en-tête et pied de la version de l’établissement (É-21 critères 1 et 2)', () => {
  cas(
    'nouvelle version validée : trois types de documents changent ; un document déjà demandé garde la sienne',
    async () => {
      // Document demandé sous la version en vigueur, produit après le changement de version.
      const avant = (await post('/editions', 'ose', { type: 'NOTES_TD', parametres: { matiere: matiereMa1 } })).body;
      const { id: _id, numero: _n, ...copieEtab } = ancienne;
      void _id;
      void _n;
      const max = await db.etablissement.aggregate({ _max: { numero: true } });
      const nouvelle = await db.etablissement.create({
        data: {
          ...(copieEtab as unknown as Parameters<typeof db.etablissement.create>[0]['data']),
          numero: (max._max.numero ?? 0) + 1,
          lignesEnteteFr: ['LIGNE DE LA NOUVELLE VERSION'],
          lignesEnteteEn: ['NEW VERSION LINE'],
          enVigueur: false,
          dateEffet: new Date('2001-01-01'),
        } as Parameters<typeof db.etablissement.create>[0]['data'],
      });
      await db.etablissement.update({ where: { id: ancienne.id }, data: { enVigueur: false } });
      await db.etablissement.update({ where: { id: nouvelle.id }, data: { enVigueur: true } });

      const demandes: [string, string, object][] = [
        ['ose', 'NOTES_TD', { matiere: matiereMa1 }],
        ['re2', 'LISTE_NOTES_ANONYMAT', { epreuve }],
        ['gs', 'LISTE_ETUDIANTS', { niveau: 'L1' }],
      ];
      for (const [compte, type, parametres] of demandes) {
        const { editionId } = (await post('/editions', compte, { type, parametres }).expect(202)).body;
        const { html, pied } = await produire(editionId);
        expect(html).toContain('LIGNE DE LA NOUVELLE VERSION');
        expect(html).not.toContain(String((ancienne.lignesEnteteFr as string[])[0]));
        expect(pied).toBeTruthy();
        expect((await db.documentEdite.findUniqueOrThrow({ where: { id: editionId } })).etablissementId).toBe(
          nouvelle.id,
        );
      }
      const garde = await produire(avant.editionId);
      expect(garde.html).not.toContain('LIGNE DE LA NOUVELLE VERSION');
      expect(garde.html).toContain(String((ancienne.lignesEnteteFr as string[])[0]));
      const archive = await get(`/editions/${avant.editionId}`, 'ose').expect(200);
      expect(archive.body.versionEntete).toBe(ancienne.numero);
    },
  );
});

describe('I1-05 : aperçu rendu de l’en-tête (É-21 critères 4, 7, 9, 10)', () => {
  const ligne = (i: number) => `LIGNE ${i} UNIVERSITÉ FACULTÉ DES SCIENCES ÉCONOMIQUES ET DE`.padEnd(60, 'S');
  const contenu = {
    nomUniversiteFr: 'Université fictive',
    nomUniversiteEn: 'Fictitious University',
    nomFaculteFr: 'Faculté fictive',
    nomFaculteEn: 'Fictitious Faculty',
    sigleUniversite: 'UF',
    sigleFaculte: 'FF',
    lignesEnteteFr: Array.from({ length: 8 }, (_, i) => ligne(i + 1)),
    lignesEnteteEn: Array.from({ length: 8 }, (_, i) => `LINE ${i + 1}`),
    coordonneesEntete: 'BP 1 Ville fictive',
    lignesPiedFr: ['Pied centré'],
    lignesPiedEn: ['Centred footer'],
    dispositionPied: 'CENTREE',
    mentionsPiedParType: { PV_UE: { fr: 'Mention du PV par UE', en: 'Report mention' } },
    elementsPied: {
      pagination: { actif: true, position: 'DROITE' },
      dateEdition: { actif: true, position: 'GAUCHE' },
      referenceCalcul: { actif: true, position: 'CENTRE' },
      versionEntete: { actif: true, position: 'CENTRE' },
      empreinte: { actif: false, position: 'DROITE' },
    },
    signataires: { PV_UE: [{ qualite: 'Le Président du jury', qualiteEn: 'The Chair', nom: 'NOM FICTIF' }] },
    dateEffet: '2099-01-01',
  };

  cas('droits : F-57 L (RE) ; refusé à l’opérateur des en-têtes', async () => {
    await post('/etablissement/apercu/rendu', 'ose', { typeDocument: 'PV_UE', contenu }).expect(403);
    await post('/etablissement/apercu/rendu?format=docx', 're', { typeDocument: 'PV_UE', contenu }).expect(400);
  });

  cas('page d’exemple : brouillon appliqué au moteur d’édition (en-tête, signataires, pied du type)', async () => {
    const requete = ApercuRequeteSchema.parse({ typeDocument: 'PV_UE', contenu });
    const { html, pied } = await app.get(ApercuService).pages(requete, 'FR');
    expect(html).toContain(ligne(8));
    expect(html).toContain('font-size: 7px'); // 8 lignes : police réduite, rien n'est coupé
    expect(html).toContain('PV PAR UE');
    expect(html).toContain('Le Président du jury');
    expect(html).toContain('NOM FICTIF');
    expect(html).toContain('>APERÇU<');
    expect(pied).toContain('Mention du PV par UE');
    expect(pied).toContain('pied-lignes centree');
    expect(pied).not.toContain('Centred footer');
    expect(pied).toContain('En-tête (brouillon)');
    expect(pied).toMatch(
      /<span class="centre">Mention du PV par UE<span class="sep"> · <\/span>Réf\. calcul : EXEMPLE/,
    );
  });

  (AVEC_CHROMIUM ? it : it.skip)(
    'rendu réel : image PNG de la première page, PDF A4',
    async () => {
      const png = await post('/etablissement/apercu/rendu', 're', { typeDocument: 'PV_UE', contenu })
        .buffer(true)
        .parse(binaire)
        .expect(200);
      expect(png.headers['content-type']).toMatch(/image\/png/);
      expect((png.body as Buffer).subarray(1, 4).toString()).toBe('PNG');
      writeFileSync(join(tmpdir(), 'fseg-apercu-etablissement.png'), png.body as Buffer);
      const pdf = await post('/etablissement/apercu/rendu?format=pdf', 're', { typeDocument: 'PV_UE', contenu })
        .buffer(true)
        .parse(binaire)
        .expect(200);
      expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    },
    60_000,
  );
});
