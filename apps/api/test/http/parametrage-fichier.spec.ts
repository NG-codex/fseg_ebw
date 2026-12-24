// Paramétrage par modèle Excel (É-27, RG-45, I1-13) : génération, aller-retour sans différence, une modification
// exactement, erreurs bloquantes (rien d'écrit), structure refusée, feuilles ignorées selon les droits, application
// en une transaction (jeu de règles soumis, affectation proposée, compte sans mot de passe utilisable), rapport.
// Jeu d'essai isolé : une année propre (examens-fixture.ts), close en fin de suite.
import type { NestExpressApplication } from '@nestjs/platform-express';
import ExcelJS from 'exceljs';
import request from 'supertest';
import type { LotImportVue, RapportParametrage } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';
import { noter } from './parametrage-test.js';

const T = 60_000; // génération et analyse de classeurs complets

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const c: Record<string, string> = {};
const http = () => request(app.getHttpServer());
const suffixe = Date.now().toString().slice(-5);

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  let auteur = '';
  for (const [nom, profils] of Object.entries({ gs: ['GS'], adm: ['ADM'], re: ['RE'], osn: ['OSN'] })) {
    const id = await preparerCompte(db, `pf.${nom}`, { profils });
    auteur ||= id;
    c[nom] = await connecter(app, `pf.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
}, 120_000);
afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

const binaire = (r: request.Test) =>
  r.buffer(true).parse((res, cb) => {
    const morceaux: Buffer[] = [];
    res.on('data', (m: Buffer) => morceaux.push(m));
    res.on('end', () => cb(null, Buffer.concat(morceaux)));
  });

async function modele(compte = 'gs', contenu = 'ACTUEL', autres = ''): Promise<Buffer> {
  const r = await binaire(
    http().get(`/api/v1/parametrage/modele?annee=${jeu.anneeId}&contenu=${contenu}${autres}`).set('Cookie', c[compte]!),
  ).expect(200);
  return r.body as Buffer;
}

async function charger(contenu: Buffer): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(contenu as unknown as ArrayBuffer);
  return wb;
}
const ecrire = async (wb: ExcelJS.Workbook) => Buffer.from(await wb.xlsx.writeBuffer());

function deposer(contenu: Buffer, compte = 'gs') {
  return http()
    .post('/api/v1/imports')
    .set('Cookie', c[compte]!)
    .field('type', 'PARAMETRAGE')
    .attach('fichier', contenu, 'parametrage.xlsx');
}

// Ligne d'une feuille dont la première cellule vaut `a` et la deuxième `b` (b facultatif).
function ligne(ws: ExcelJS.Worksheet, a: string, b?: string): ExcelJS.Row {
  let trouvee: ExcelJS.Row | undefined;
  ws.eachRow((r) => {
    if (String(r.getCell(1).value) === a && (b === undefined || String(r.getCell(2).value) === b)) trouvee ??= r;
  });
  if (!trouvee) throw new Error(`ligne ${a} ${b ?? ''} absente de ${ws.name}`);
  return trouvee;
}

function premiereLibre(ws: ExcelJS.Worksheet): number {
  let n = 2;
  while (ws.getRow(n).getCell(1).value !== null && ws.getRow(n).getCell(1).value !== undefined) n++;
  return n;
}

const rapport = (r: request.Response) => (r.body as LotImportVue).parametrage as RapportParametrage;
const feuille = (p: RapportParametrage, f: string) => p.feuilles.find((x) => x.feuille === f)!;

describe('É-27 génération du modèle', () => {
  it(
    'F-71 L : RE télécharge, OSN refusé ; feuilles, Lisez-moi, listes cachées, colonnes protégées',
    async () => {
      await http().get(`/api/v1/parametrage/modele?annee=${jeu.anneeId}`).set('Cookie', c.osn!).expect(403);
      await modele('re');
      const wb = await charger(await modele());
      expect(wb.worksheets.map((w) => w.name)).toEqual([
        'Lisez-moi',
        'Listes',
        'Établissement',
        'Signataires',
        'Année',
        'Cycles',
        'Niveaux',
        'Filières',
        'Spécialités',
        'Formations',
        'UE',
        'Matières',
        'Règles',
        'Enseignants',
        'Salles',
        'Affectations',
        'Comptes',
      ]);
      expect(ligne(wb.getWorksheet('Année')!, jeu.libelle).getCell(2).value).toBeInstanceOf(Date);
      expect(ligne(wb.getWorksheet('Niveaux')!, 'L1').getCell(4).value).toBeTruthy(); // cycle du niveau
      expect(wb.getWorksheet('Listes')!.state).toBe('hidden');
      expect(wb.getWorksheet('Lisez-moi')!.getCell('B3').value).toBe(jeu.libelle);
      const ue = wb.getWorksheet('UE')!;
      expect(ue.getRow(1).getCell(1).value).toBe('Formation');
      expect(ligne(ue, 'L1 SEG', 'UE1A').getCell(6).value).toBe(6);
      expect(ue.getCell('A2').dataValidation?.type).toBe('list');
      expect(ue.getCell('H2').protection?.locked).not.toBe(false); // verrouillée (valeur par défaut d'Excel)
      expect(ue.getCell('C2').protection?.locked).toBe(false);
      // Feuilles choisies, langue anglaise, contenu vide.
      const en = await charger(await modele('gs', 'VIDE', '&feuilles=ue,regles&langue=EN'));
      expect(en.worksheets.map((w) => w.name)).toEqual(['Lisez-moi', 'Listes', 'UE', 'Règles']);
      expect(en.getWorksheet('UE')!.getRow(1).getCell(1).value).toBe('Programme');
      expect(en.getWorksheet('UE')!.getCell('B2').value).toBeNull();
      await http().get('/api/v1/parametrage/modele?feuilles=XYZ').set('Cookie', c.gs!).expect(400);
    },
    T,
  );
});

describe('É-27 aperçu du modèle', () => {
  it(
    'F-71 L : colonnes et premières lignes réelles des feuilles choisies, sans fichier ni journal ; OSN refusé',
    async () => {
      const url = `/api/v1/parametrage/modele/apercu?annee=${jeu.anneeId}`;
      await http().get(url).set('Cookie', c.osn!).expect(403);
      const avant = await db.journalAudit.count({ where: { action: 'MODELE_PARAMETRAGE_GENERE' } });
      const r = await http().get(`${url}&feuilles=ue,regles`).set('Cookie', c.re!).expect(200);
      expect(r.body.annee).toBe(jeu.libelle);
      expect(r.body.feuilles.map((f: { feuille: string }) => f.feuille)).toEqual(['UE', 'REGLES']);
      const ue = r.body.feuilles[0];
      expect(ue.colonnes[0]).toEqual({ libelle: 'Formation', nature: 'liste', obligatoire: true });
      expect(ue.colonnes.some((x: { nature: string }) => x.nature === 'calculee')).toBe(true);
      expect(ue.total).toBe(3); // UE1A, UE1B (L1 SEG), UE3A (L3 CCA)
      expect(ue.lignes[0].slice(0, 2)).toEqual(['L1 SEG', 'UE1A']);
      const vide = await http().get(`${url}&contenu=VIDE&langue=EN&feuilles=ue`).set('Cookie', c.gs!).expect(200);
      expect(vide.body.feuilles[0]).toMatchObject({ total: 0, lignes: [] });
      expect(vide.body.feuilles[0].colonnes[0].libelle).toBe('Programme');
      expect(await db.journalAudit.count({ where: { action: 'MODELE_PARAMETRAGE_GENERE' } })).toBe(avant);
    },
    T,
  );
});

describe('É-27 analyse et application', () => {
  it(
    'critères 1 et 2 : un modèle vide ou pré-rempli rechargé tel quel ne change rien ; Comptes ignorée pour GS',
    async () => {
      const vide = rapport(await deposer(await modele('gs', 'VIDE')).expect(201));
      expect(vide.totaux).toMatchObject({ creations: 0, modifications: 0, erreurs: 0 });
      const r = await deposer(await modele()).expect(201);
      const p = rapport(r);
      expect(p.totaux).toMatchObject({ creations: 0, modifications: 0, desactivations: 0, erreurs: 0 });
      expect(p.totaux.inchangees).toBeGreaterThan(0);
      expect(feuille(p, 'COMPTES').statut).toBe('IGNOREE'); // critère 7
      expect(feuille(p, 'UE').statut).toBe('TRAITEE');
      expect(p.applicable).toBe(true);
      expect((r.body as LotImportVue).type).toBe('PARAMETRAGE');
    },
    T,
  );

  it(
    'critère 2 : une cellule modifiée donne exactement une modification ; application et journal',
    async () => {
      const wb = await charger(await modele());
      ligne(wb.getWorksheet('UE')!, 'L1 SEG', 'UE1B').getCell(3).value = 'Unité renommée';
      const r = await deposer(await ecrire(wb)).expect(201);
      const p = rapport(r);
      expect(p.totaux).toMatchObject({ creations: 0, modifications: 1, erreurs: 0 });
      const modifiee = feuille(p, 'UE').lignes.find((l) => l.statut === 'MODIFICATION')!;
      expect(modifiee.differences).toEqual([{ champ: 'intitule', ancienne: 'UE UE1B', nouvelle: 'Unité renommée' }]);
      // Rapport annoté.
      const annote = await charger(
        (await binaire(http().get(`/api/v1/imports/${r.body.id}/rapport`).set('Cookie', c.gs!)).expect(200))
          .body as Buffer,
      );
      const ue = annote.getWorksheet('UE')!;
      expect(ue.getRow(1).getCell(9).value).toBe('Résultat de l’analyse'.replace('’', "'"));
      expect(String(ligne(ue, 'L1 SEG', 'UE1B').getCell(9).value)).toContain('Modification');

      const x = await http().post(`/api/v1/imports/${r.body.id}/executer`).set('Cookie', c.gs!).expect(200);
      expect(x.body.statut).toBe('VALIDE');
      const ueBase = await db.ue.findFirstOrThrow({ where: { code: 'UE1B', formation: { anneeId: jeu.anneeId } } });
      expect(ueBase).toMatchObject({ intitule: 'Unité renommée', version: 2 });
      expect(
        await db.journalAudit.count({ where: { action: 'PARAMETRAGE_IMPORTE', objet: 'Ue', objetId: ueBase.id } }),
      ).toBe(1);
      // Une seconde exécution est refusée.
      await http().post(`/api/v1/imports/${r.body.id}/executer`).set('Cookie', c.gs!).expect(409);
    },
    T,
  );

  it(
    'critères 3 et 6 : une erreur empêche l’application, rien n’est écrit ; une ligne supprimée ne supprime rien',
    async () => {
      const wb = await charger(await modele());
      const mat = wb.getWorksheet('Matières')!;
      const ma1 = ligne(mat, 'L1 SEG', 'UE1A');
      ma1.getCell(8).value = 20; // 70 + 20 + 0 = 90
      ligne(wb.getWorksheet('UE')!, 'L1 SEG', 'UE1B').getCell(3).value = 'Autre intitulé';
      const ens = wb.getWorksheet('Enseignants')!;
      ens.spliceRows(2, 1); // ligne retirée : sans effet
      const r = await deposer(await ecrire(wb)).expect(201);
      const p = rapport(r);
      expect(p.applicable).toBe(false);
      const erreur = feuille(p, 'MATIERES').lignes.find((l) => l.statut === 'ERREUR')!;
      expect(erreur.erreurs[0]!.message).toContain('90 %');
      const x = await http().post(`/api/v1/imports/${r.body.id}/executer`).set('Cookie', c.gs!).expect(422);
      expect(x.body.code).toBe('REGLE_METIER');
      const ue = await db.ue.findFirstOrThrow({ where: { code: 'UE1B', formation: { anneeId: jeu.anneeId } } });
      expect(ue.intitule).toBe('Unité renommée');
      expect((await db.lotImport.findUniqueOrThrow({ where: { id: r.body.id } })).statut).toBe('ANALYSE');
    },
    T,
  );

  it(
    'classeur préparé sur une autre installation : année retrouvée par son libellé, refusée si elle n’existe pas',
    async () => {
      const wb = await charger(await modele());
      wb.getWorksheet('Lisez-moi')!.getCell('B4').value = '00000000-0000-4000-8000-000000000000';
      const r = await deposer(await ecrire(wb)).expect(201);
      expect((await db.lotImport.findUniqueOrThrow({ where: { id: r.body.id } })).anneeId).toBe(jeu.anneeId);
      wb.getWorksheet('Lisez-moi')!.getCell('B3').value = '1901-1902';
      const inconnue = await deposer(await ecrire(wb)).expect(422);
      expect(inconnue.body.message).toContain('1901-1902');
    },
    T,
  );

  it(
    'critère 5 : colonne renommée ou fichier étranger refusés à l’analyse',
    async () => {
      const wb = await charger(await modele());
      wb.getWorksheet('UE')!.getCell('C1').value = 'Libellé';
      const r = await deposer(await ecrire(wb)).expect(422);
      expect(r.body.message).toContain('structure du modèle');
      const etranger = new ExcelJS.Workbook();
      etranger.addWorksheet('Feuille').addRow(['a', 'b']);
      await deposer(await ecrire(etranger)).expect(422);
    },
    T,
  );

  it(
    'créations : formation, UE et matières (RG-05), enseignant, affectation proposée ; règles soumises à RE',
    async () => {
      const wb = await charger(await modele());
      const n = (ws: ExcelJS.Worksheet, valeurs: (string | number | Date | null)[]) => {
        const row = ws.getRow(premiereLibre(ws));
        valeurs.forEach((v, i) => (row.getCell(i + 1).value = v));
      };
      const code = `ENS-9${suffixe}`;
      n(wb.getWorksheet('Formations')!, ['L2', 'SEG', null]);
      n(wb.getWorksheet('UE')!, ['L2 SEG', 'UE2A', 'Unité nouvelle', 'New unit', 1, 5]);
      n(wb.getWorksheet('Matières')!, [
        'L2 SEG',
        'UE2A',
        'MN1',
        'Matière nouvelle 1',
        null,
        3,
        70,
        30,
        0,
        'PRESENCE_ET_CC',
      ]);
      n(wb.getWorksheet('Matières')!, ['L2 SEG', 'UE2A', 'MN2', 'Matière nouvelle 2', null, 2, 100, 0, null, null]);
      n(wb.getWorksheet('Enseignants')!, [code, 'Essai', 'Paul', 'Assistant', null, null, null, 'O']);
      n(wb.getWorksheet('Affectations')!, [
        'L1 SEG',
        'MA1',
        code,
        'RESPONSABLE',
        null,
        new Date(Date.UTC(2001, 10, 2)),
        'O',
      ]);
      ligne(wb.getWorksheet('Règles')!, 'delaiRequetesJours').getCell(2).value = 10;
      const r = await deposer(await ecrire(wb)).expect(201);
      const p = rapport(r);
      expect(p.totaux).toMatchObject({ creations: 6, modifications: 1, erreurs: 0 });
      expect(p.validationsDemandees.sort()).toEqual(['AFFECTATIONS', 'JEU_REGLES']);
      await http().post(`/api/v1/imports/${r.body.id}/executer`).set('Cookie', c.gs!).expect(200);

      const formation = await db.formation.findFirstOrThrow({
        where: { anneeId: jeu.anneeId, niveau: { code: 'L2' } },
        include: { ues: { include: { matieres: true } } },
      });
      expect(formation.ues[0]!.matieres.map((m) => m.code).sort()).toEqual(['MN1', 'MN2']);
      expect(formation.ues[0]!.matieres.find((m) => m.code === 'MN2')!.avecTd).toBe(false);
      const af = await db.affectationEnseignement.findFirstOrThrow({ where: { enseignant: { code } } });
      expect(af).toMatchObject({ statut: 'PROPOSEE', role: 'RESPONSABLE' });
      const jeux = await db.jeuRegles.findMany({ where: { anneeId: jeu.anneeId }, orderBy: { version: 'asc' } });
      expect(jeux.map((j) => j.statut)).toEqual(['VALIDE', 'EN_ATTENTE']); // critère 4 : la version 1 reste en vigueur
      expect((jeux[1]!.parametres as { delaiRequetesJours: number }).delaiRequetesJours).toBe(10);

      // Nouvelle modification des règles : refusée tant que la version 2 attend sa validation.
      const wb2 = await charger(await modele());
      ligne(wb2.getWorksheet('Règles')!, 'delaiRequetesJours').getCell(2).value = 12;
      const p2 = rapport(await deposer(await ecrire(wb2)).expect(201));
      expect(feuille(p2, 'REGLES').lignes.find((l) => l.statut === 'ERREUR')!.erreurs[0]!.message).toContain(
        'version 2',
      );
    },
    T,
  );

  it(
    'RG-05, UE sans matière, références inconnues, double responsable, doublons',
    async () => {
      const wb = await charger(await modele());
      const n = (ws: ExcelJS.Worksheet, valeurs: (string | number | Date | null)[]) => {
        const row = ws.getRow(premiereLibre(ws));
        valeurs.forEach((v, i) => (row.getCell(i + 1).value = v));
      };
      n(wb.getWorksheet('UE')!, ['L1 SEG', 'UE1C', 'Sans matière', null, 2, 4]);
      n(wb.getWorksheet('UE')!, ['L9 XXX', 'UE9', 'Formation inconnue', null, 1, 4]);
      ligne(wb.getWorksheet('UE')!, 'L1 SEG', 'UE1A').getCell(6).value = 7; // matières : 6 crédits
      n(wb.getWorksheet('Affectations')!, [
        'L1 SEG',
        'MCOM',
        'ENS-0000',
        'CHARGE_TD',
        null,
        new Date(Date.UTC(2001, 10, 2)),
        null,
      ]);
      n(wb.getWorksheet('Enseignants')!, ['ENS-0000', 'Doublon', 'Un', null, null, null, null, null]);
      n(wb.getWorksheet('Enseignants')!, ['ENS-0000', 'Doublon', 'Deux', null, null, null, null, null]);
      const p = rapport(await deposer(await ecrire(wb)).expect(201));
      const messages = (f: string) => feuille(p, f).lignes.flatMap((l) => l.erreurs.map((e) => e.message));
      expect(messages('UE').join('|')).toMatch(/au moins une matière/);
      expect(messages('UE').join('|')).toMatch(/7 crédits déclarés, 6 crédits de matières/);
      expect(messages('UE').join('|')).toMatch(/L9 XXX/);
      expect(messages('ENSEIGNANTS').join('|')).toMatch(/ligne \d+/);
      expect(messages('AFFECTATIONS').length).toBeGreaterThan(0);
    },
    T,
  );

  it(
    'critère 9 : crédits figés dans un semestre où une note existe ; l’intitulé reste modifiable',
    async () => {
      const ma1 = await db.matiere.findFirstOrThrow({
        where: { code: 'MA1', ue: { formation: { anneeId: jeu.anneeId, niveau: { code: 'L1' } } } },
      });
      await noter(db, ma1.id);
      const wb = await charger(await modele());
      const ligneMa1 = ligne(wb.getWorksheet('Matières')!, 'L1 SEG', 'UE1A');
      expect(ligneMa1.getCell(3).value).toBe('MA1');
      ligneMa1.getCell(6).value = 4;
      const p = rapport(await deposer(await ecrire(wb)).expect(201));
      expect(feuille(p, 'MATIERES').lignes.find((l) => l.statut === 'ERREUR')!.erreurs[0]!.message).toContain(
        'semestre 1',
      );
      ligneMa1.getCell(6).value = 3;
      ligneMa1.getCell(4).value = 'Matière renommée';
      expect(rapport(await deposer(await ecrire(wb)).expect(201)).totaux).toMatchObject({
        modifications: 1,
        erreurs: 0,
      });
    },
    T,
  );

  it(
    'identité, signataires, année, référentiel, salles : nouvelle version SOUMISE (jamais validée), année EN_PREPARATION',
    async () => {
      const wb = await charger(await modele());
      const n = (ws: ExcelJS.Worksheet, valeurs: (string | number | Date | null)[]) => {
        const row = ws.getRow(premiereLibre(ws));
        valeurs.forEach((v, i) => (row.getCell(i + 1).value = v));
      };
      const etab = wb.getWorksheet('Établissement')!;
      const coordonnees = `BP ${suffixe} Essai`;
      let cellule: ExcelJS.Cell | undefined;
      etab.eachRow((r) => {
        if (r.getCell(1).value === 'coordonneesEntete') cellule = r.getCell(2);
      });
      if (cellule) cellule.value = coordonnees;
      else n(etab, ['coordonneesEntete', coordonnees]);
      n(wb.getWorksheet('Signataires')!, ['STATISTIQUES', 6, 'Le Doyen essai', 'The Dean', null, 'O']);
      const an = 2200 + (Number(suffixe) % 700);
      n(wb.getWorksheet('Année')!, [
        `${an}-${an + 1}`,
        new Date(Date.UTC(an, 9, 1)),
        new Date(Date.UTC(an + 1, 8, 30)),
      ]);
      n(wb.getWorksheet('Filières')!, [`F${suffixe}`, 'Filière essai', 'Test field']);
      n(wb.getWorksheet('Spécialités')!, [`S${suffixe}`, 'Spécialité essai', null, `F${suffixe}`, 'O']);
      n(wb.getWorksheet('Salles')!, [`Salle ${suffixe}`, 45]);
      const avant = await db.etablissement.aggregate({ _max: { numero: true } });
      const enVigueur = await db.etablissement.findFirst({ where: { enVigueur: true } });
      const r = await deposer(await ecrire(wb)).expect(201);
      const p = rapport(r);
      expect(p.totaux.erreurs).toBe(0);
      expect(p.validationsDemandees).toEqual(expect.arrayContaining(['ETABLISSEMENT', 'ANNEE']));
      expect(feuille(p, 'SALLES').lignes.find((l) => l.statut === 'CREATION')!.cle).toBe(`Salle ${suffixe}`);
      await http().post(`/api/v1/imports/${r.body.id}/executer`).set('Cookie', c.gs!).expect(200);

      const v = await db.etablissement.findFirstOrThrow({ where: { numero: (avant._max.numero ?? 0) + 1 } });
      expect(v).toMatchObject({
        statut: 'SOUMISE',
        enVigueur: false,
        valideParId: null,
        coordonneesEntete: coordonnees,
      });
      expect((v.signataires as Record<string, unknown[]>).STATISTIQUES).toContainEqual({
        qualite: 'Le Doyen essai',
        qualiteEn: 'The Dean',
        nom: null,
      });
      // La version en vigueur ne change pas avant la validation de RF (É-21).
      expect((await db.etablissement.findFirst({ where: { enVigueur: true } }))?.id).toBe(enVigueur?.id);
      // GS, auteur de la version, ne la valide pas (F-57 V, quatre yeux).
      await http().post(`/api/v1/etablissement/versions/${v.id}/valider`).set('Cookie', c.gs!).expect(403);
      expect(
        await db.journalAudit.count({
          where: { objetId: v.id, action: { in: ['PARAMETRAGE_IMPORTE', 'ETABLISSEMENT_SOUMIS'] } },
        }),
      ).toBe(2);

      const annee = await db.anneeAcademique.findUniqueOrThrow({ where: { libelle: `${an}-${an + 1}` } });
      expect(annee.statut).toBe('EN_PREPARATION');
      expect(await db.journalAudit.count({ where: { objetId: annee.id, action: 'ANNEE_CREEE' } })).toBe(1);
      const sp = await db.specialite.findUniqueOrThrow({ where: { code: `S${suffixe}` }, include: { filiere: true } });
      expect(sp.filiere.code).toBe(`F${suffixe}`);
      expect((await db.salle.findUniqueOrThrow({ where: { nom: `Salle ${suffixe}` } })).capacite).toBe(45);
      await db.anneeAcademique.update({ where: { id: annee.id }, data: { statut: 'CLOTUREE' } });
    },
    T,
  );

  it(
    'I1-06b : enseignant modifié et affectation clôturée par le fichier (Actif = N), de bout en bout',
    async () => {
      const code = `ENS-8${suffixe}`;
      const ens = await db.enseignant.create({ data: { code, nom: 'FICHIER', prenoms: 'Essai' } });
      const ma1 = await db.matiere.findFirstOrThrow({
        where: { code: 'MCOM', ue: { formation: { anneeId: jeu.anneeId, niveau: { code: 'L1' } } } },
      });
      const af = await db.affectationEnseignement.create({
        data: {
          matiereId: ma1.id,
          enseignantId: ens.id,
          role: 'CHARGE_TD',
          dateDebut: new Date(Date.UTC(2001, 10, 2)),
          statut: 'VALIDEE',
          creeParId: (await db.utilisateur.findUniqueOrThrow({ where: { identifiant: 'pf.re' } })).id,
        },
      });
      const wb = await charger(await modele());
      ligne(wb.getWorksheet('Enseignants')!, code).getCell(4).value = 'Maître-assistant';
      wb.getWorksheet('Affectations')!.eachRow((x) => {
        if (x.getCell(2).value === 'MCOM' && x.getCell(3).value === code) x.getCell(7).value = 'N';
      });
      const r = await deposer(await ecrire(wb)).expect(201);
      const p = rapport(r);
      expect(p.totaux).toMatchObject({ modifications: 1, desactivations: 1, erreurs: 0 });
      await http().post(`/api/v1/imports/${r.body.id}/executer`).set('Cookie', c.gs!).expect(200);
      expect((await db.enseignant.findUniqueOrThrow({ where: { id: ens.id } })).grade).toBe('Maître-assistant');
      const close = await db.affectationEnseignement.findUniqueOrThrow({ where: { id: af.id } });
      expect(close.statut).toBe('CLOTUREE');
      expect(close.dateFin).not.toBeNull();
    },
    T,
  );

  it(
    'compte lié par la feuille Enseignants (RG-40, F-67) : après validation de RF, l’enseignant voit ses affectations',
    async () => {
      const identifiant = `pf.ens.${suffixe}`.toLowerCase();
      await preparerCompte(db, identifiant, { profils: ['ENS'] });
      await preparerCompte(db, 'pf.rf', { profils: ['RF'] });
      const [a, b] = [`ENS-7${suffixe}`, `ENS-6${suffixe}`];
      const ajouter = (ws: ExcelJS.Worksheet, valeurs: (string | Date | null)[]) => {
        const n = premiereLibre(ws);
        valeurs.forEach((v, i) => (ws.getRow(n).getCell(i + 1).value = v));
      };
      // Compte inconnu, puis compte déjà pris dans le même fichier.
      const faux = await charger(await modele());
      const ws = faux.getWorksheet('Enseignants')!;
      expect(ws.getRow(1).getCell(9).value).toBe('Compte de connexion (identifiant)');
      ajouter(ws, [a, 'Lié', 'Un', null, null, null, null, 'O', identifiant]);
      ajouter(ws, [b, 'Lié', 'Deux', null, null, null, null, 'O', identifiant]);
      ajouter(ws, [`ENS-5${suffixe}`, 'Lié', 'Trois', null, null, null, null, 'O', 'compte.absent']);
      const messages = feuille(rapport(await deposer(await ecrire(faux)).expect(201)), 'ENSEIGNANTS')
        .lignes.filter((l) => l.statut === 'ERREUR')
        .map((l) => l.erreurs[0]!.message);
      expect(messages).toEqual([expect.stringContaining('déjà lié'), expect.stringContaining('introuvable')]);

      const wb = await charger(await modele());
      ajouter(wb.getWorksheet('Enseignants')!, [a, 'Lié', 'Un', null, null, null, null, 'O', identifiant]);
      ajouter(wb.getWorksheet('Affectations')!, [
        'L1 SEG',
        'MS2',
        a,
        'CHARGE_TD',
        null,
        new Date(Date.UTC(2001, 10, 2)),
        'O',
      ]);
      const r = await deposer(await ecrire(wb)).expect(201);
      expect(rapport(r).totaux).toMatchObject({ creations: 2, erreurs: 0 });
      await http().post(`/api/v1/imports/${r.body.id}/executer`).set('Cookie', c.gs!).expect(200);
      const af = await db.affectationEnseignement.findFirstOrThrow({ where: { enseignant: { code: a } } });
      await http()
        .post('/api/v1/affectations/valider')
        .set('Cookie', await connecter(app, 'pf.rf'))
        .send({ ids: [af.id], decision: 'VALIDER' })
        .expect(200);
      const vues = await http()
        .get(`/api/v1/affectations?annee=${jeu.anneeId}`)
        .set('Cookie', await connecter(app, identifiant))
        .expect(200);
      expect(vues.body.map((x: { id: string }) => x.id)).toEqual([af.id]);

      // Le lien est réécrit dans le modèle ; un classeur téléchargé avant cette colonne reste accepté sans rien changer.
      const ancien = await charger(await modele());
      const feuilleEns = ancien.getWorksheet('Enseignants')!;
      expect(ligne(feuilleEns, a).getCell(9).value).toBe(identifiant);
      feuilleEns.eachRow((x) => (x.getCell(9).value = null));
      const relu = await deposer(await ecrire(ancien)).expect(201);
      expect(rapport(relu).totaux).toMatchObject({ creations: 0, modifications: 0, erreurs: 0 });
    },
    T,
  );

  it(
    'critères 7 et 8 : ADM n’applique que la feuille Comptes ; compte créé sans mot de passe utilisable',
    async () => {
      const wb = await charger(await modele('adm'));
      const ws = wb.getWorksheet('Comptes')!;
      const n = premiereLibre(ws);
      const identifiant = `param.${suffixe}`;
      [identifiant, 'NOUVEAU', 'Agent', null, null, 'OSE'].forEach((v, i) => (ws.getRow(n).getCell(i + 1).value = v));
      [`param.b${suffixe}`, 'CUMUL', 'Agent', null, null, 'GS, RE'].forEach(
        (v, i) => (ws.getRow(n + 1).getCell(i + 1).value = v),
      );
      const r = await deposer(await ecrire(wb), 'adm').expect(201);
      const p = rapport(r);
      expect(p.feuilles.filter((f) => f.statut === 'TRAITEE').map((f) => f.feuille)).toEqual(['COMPTES']);
      expect(feuille(p, 'UE').statut).toBe('IGNOREE');
      expect(feuille(p, 'COMPTES').lignes.find((l) => l.statut === 'ERREUR')!.erreurs[0]!.message).toContain(
        'soumis à condition',
      );
      // Sans la ligne en erreur : application.
      ws.spliceRows(n + 1, 1);
      const ok = await deposer(await ecrire(wb), 'adm').expect(201);
      expect(rapport(ok).totaux).toMatchObject({ creations: 1, erreurs: 0 });
      await http().post(`/api/v1/imports/${ok.body.id}/executer`).set('Cookie', c.gs!).expect(422); // relu avec les droits de GS : Comptes ignorée, rien n'est écrit
      await http().post(`/api/v1/imports/${ok.body.id}/executer`).set('Cookie', c.adm!).expect(200);
      const u = await db.utilisateur.findUniqueOrThrow({ where: { identifiant }, include: { roles: true } });
      expect(u.doitChangerMotDePasse).toBe(true);
      expect(u.roles.map((x) => x.profil)).toEqual(['OSE']);
      await request(app.getHttpServer())
        .post('/api/v1/auth/connexion')
        .send({ identifiant, motDePasse: 'Test-Acces-2026' })
        .expect(401);
    },
    T,
  );
});
