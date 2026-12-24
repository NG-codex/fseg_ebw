// Feuilles Établissement, Signataires, Année, référentiel et Salles du modèle de paramétrage (É-27, RG-45) :
// génération (listes, colonnes protégées, lecture en retour) et analyse sans écriture, sur un contexte fictif.
import ExcelJS from 'exceljs';
import { EtablissementSaisieSchema, type FeuilleParametrage } from '@fseg/contrats';
import type { HabilitationsService } from '../../comptes/habilitations.service.js';
import { JEU_REGLES_PAR_DEFAUT } from '../../seed/jeu-regles-defaut.js';
import { analyser, aplatir, celluleRegle, etablissementAPlat, type ContexteParametrage } from './analyse.js';
import { genererClasseur, lireClasseurParametrage, PARAMETRES_ETABLISSEMENT, type LigneLue } from './modele.js';

const h = { autorise: () => true, profilsComposes: () => ({}) } as unknown as HabilitationsService;
const sansDroit = { autorise: () => false, profilsComposes: () => ({}) } as unknown as HabilitationsService;

const identite = EtablissementSaisieSchema.parse({
  nomUniversiteFr: "Université d'Essai",
  nomUniversiteEn: 'University of Test',
  nomFaculteFr: 'Faculté des sciences économiques',
  nomFaculteEn: 'Faculty of Economics',
  sigleUniversite: 'UE',
  sigleFaculte: 'FSE',
  lignesEnteteFr: ['RÉPUBLIQUE', 'Paix'],
  lignesEnteteEn: ['REPUBLIC', 'Peace'],
  signataires: { RELEVE_NOTES: [{ qualite: 'Le Doyen', qualiteEn: 'The Dean', nom: 'NOM FICTIF' }] },
  mentionsPiedParType: { RELEVE_NOTES: { fr: 'Un seul exemplaire.', en: 'One copy only.' } },
  dateEffet: '2001-01-01',
});

function contexte(avecIdentite = true): ContexteParametrage {
  return {
    annee: { id: 'a1', libelle: '2001-2002', dateDebut: new Date('2001-10-01'), dateFin: new Date('2002-09-30') },
    etablissement: avecIdentite ? { numero: 3, saisie: identite } : null,
    annees: new Map([['2001-2002', { id: 'a1', dateDebut: '2001-10-01', dateFin: '2002-09-30' }]]),
    cycles: new Map([['LIC', { id: 'c1', code: 'LIC', libelle: 'Licence', libelleEn: 'Bachelor', actif: true }]]),
    niveaux: new Map([
      [
        'L1',
        {
          id: 'n1',
          code: 'L1',
          libelle: 'Licence 1',
          libelleEn: null,
          ordre: 1,
          cycle: { code: 'LIC', actif: true },
          avecFormations: true,
        },
      ],
    ]),
    filieres: new Map([['SEG', { id: 'f1', code: 'SEG', libelle: 'Sciences éco', libelleEn: null }]]),
    specialites: new Map(),
    salles: new Map([['Amphi A', { id: 's1', capacite: 300 }]]),
    formations: new Map([['L1 SEG', 'fo1']]),
    ues: new Map(),
    matieres: new Map(),
    semestresVerrouilles: new Set(),
    jeu: { parametres: null, enCours: null },
    enseignants: new Map(),
    affectations: new Map(),
    responsables: new Map(),
    comptes: new Map(),
  };
}

const lignes = (...l: Record<string, string | number | Date | null>[]): LigneLue[] =>
  l.map((valeurs, i) => ({ numero: i + 2, valeurs }));

function analyse(feuilles: Partial<Record<FeuilleParametrage, LigneLue[]>>, ctx = contexte(), droits = h) {
  return analyser(
    'FSEG-PARAM-1',
    new Map(Object.entries(feuilles)) as Map<FeuilleParametrage, LigneLue[]>,
    ctx,
    ['GS'],
    droits,
  );
}
const feuille = (a: ReturnType<typeof analyse>, f: FeuilleParametrage) => a.feuilles.find((x) => x.feuille === f)!;

describe('É-27 feuilles Établissement et Signataires (F-57, É-21)', () => {
  const actuelles = () =>
    lignes(...[...etablissementAPlat(identite)].map(([parametre, valeur]) => ({ parametre, valeur })));

  it('relue telle quelle : aucune modification, aucune nouvelle version', () => {
    const a = analyse({ ETABLISSEMENT: actuelles() });
    expect(feuille(a, 'ETABLISSEMENT').lignes.every((l) => l.statut === 'INCHANGEE')).toBe(true);
    expect(a.etablissement).toBeNull();
  });

  it('une ligne d’en-tête changée et un signataire ajouté : une nouvelle version, logos et pied repris', () => {
    const l = actuelles();
    l.find((x) => x.valeurs.parametre === 'enteteFr.2')!.valeurs.valeur = 'Paix - Travail - Patrie';
    const a = analyse({
      ETABLISSEMENT: l,
      SIGNATAIRES: lignes(
        { typeDocument: 'RELEVE_NOTES', rang: 1, qualite: 'Le Doyen', qualiteEn: 'The Dean', nom: null, actif: 'O' },
        { typeDocument: 'PV_UE', rang: 1, qualite: 'Le Président', qualiteEn: 'The Chair', nom: null, actif: null },
      ),
    });
    const modifiee = feuille(a, 'ETABLISSEMENT').lignes.find((x) => x.statut === 'MODIFICATION')!;
    expect(modifiee.differences).toEqual([
      { champ: 'enteteFr.2', ancienne: 'Paix', nouvelle: 'Paix - Travail - Patrie' },
    ]);
    expect(feuille(a, 'SIGNATAIRES').lignes.map((x) => x.statut)).toEqual(['INCHANGEE', 'CREATION']);
    const v = a.etablissement as typeof identite;
    expect(v.lignesEnteteFr).toEqual(['RÉPUBLIQUE', 'Paix - Travail - Patrie']);
    expect(v.signataires.PV_UE).toEqual([{ qualite: 'Le Président', qualiteEn: 'The Chair', nom: null }]);
    expect(v.signataires.RELEVE_NOTES![0]!.nom).toBe('NOM FICTIF'); // nom vide : inchangé
    expect(v.mentionsPiedParType.RELEVE_NOTES).toEqual({ fr: 'Un seul exemplaire.', en: 'One copy only.' });
  });

  it('« Actif = N » retire un signataire ; erreurs : paramètre inconnu, date passée, lignes non appariées', () => {
    const retrait = analyse({
      SIGNATAIRES: lignes({
        typeDocument: 'RELEVE_NOTES',
        rang: 1,
        qualite: 'Le Doyen',
        qualiteEn: 'The Dean',
        actif: 'N',
      }),
    });
    expect(feuille(retrait, 'SIGNATAIRES').lignes[0]!.statut).toBe('DESACTIVATION');
    expect((retrait.etablissement as typeof identite).signataires.RELEVE_NOTES).toBeUndefined();

    const a = analyse({
      ETABLISSEMENT: lignes({ parametre: 'logo', valeur: 'x' }, { parametre: 'dateEffet', valeur: '01/01/2000' }),
    });
    const erreurs = feuille(a, 'ETABLISSEMENT').lignes.map((l) => l.problemes.map((p) => p.cle));
    expect(erreurs).toEqual([
      ['erreurs.parametrage.parametreEtablissementInconnu'],
      ['erreurs.etablissement.dateEffetPassee'],
    ]);
    const nonAppariees = analyse({ ETABLISSEMENT: lignes({ parametre: 'enteteFr.3', valeur: 'Ligne seule' }) });
    expect(feuille(nonAppariees, 'ETABLISSEMENT').lignes[0]!.problemes[0]!.cle).toBe(
      'erreurs.etablissement.lignesAppariees',
    );
    expect(nonAppariees.etablissement).toBeNull();
  });

  it('première version : les noms, sigles et la première ligne d’en-tête sont exigés', () => {
    const a = analyse(
      { ETABLISSEMENT: lignes({ parametre: 'nomUniversiteFr', valeur: 'Université' }) },
      contexte(false),
    );
    const l = feuille(a, 'ETABLISSEMENT').lignes[0]!;
    expect(l.statut).toBe('ERREUR');
    expect(l.problemes.map((p) => p.params?.parametre)).toContain('sigleFaculte');
  });

  it('sans le droit F-57 E, les deux feuilles sont ignorées', () => {
    const a = analyse({ ETABLISSEMENT: actuelles() }, contexte(), sansDroit);
    expect(feuille(a, 'ETABLISSEMENT').statut).toBe('IGNOREE');
    expect(feuille(a, 'ETABLISSEMENT').lignes).toEqual([]);
  });
});

describe('É-27 feuille Année (F-01)', () => {
  it('création « en préparation » ; dates d’une année existante non modifiables ; libellé contrôlé', () => {
    const a = analyse({
      ANNEE: lignes(
        { libelle: '2001-2002', dateDebut: new Date('2001-10-01'), dateFin: new Date('2002-09-30') },
        { libelle: '2002-2003', dateDebut: '01/10/2002', dateFin: '30/09/2003' },
        { libelle: '2001-2002', dateDebut: null, dateFin: null },
      ),
    });
    expect(feuille(a, 'ANNEE').lignes.map((l) => l.statut)).toEqual(['INCHANGEE', 'CREATION', 'ERREUR']);
    expect(feuille(a, 'ANNEE').lignes[1]!.donnees).toMatchObject({ dateDebut: '2002-10-01', dateFin: '2003-09-30' });
    const b = analyse({
      ANNEE: lignes(
        { libelle: '2001-2002', dateDebut: '02/10/2001', dateFin: '30/09/2002' },
        { libelle: '2003-2005', dateDebut: '01/10/2003', dateFin: '30/09/2004' },
      ),
    });
    expect(feuille(b, 'ANNEE').lignes.map((l) => l.problemes[0]?.cle)).toEqual([
      'erreurs.parametrage.anneeNonModifiable',
      'erreurs.annee.libelle',
    ]);
  });
});

describe('É-27 feuille Règles d’une année sans jeu de règles (F-05)', () => {
  it('les valeurs par défaut relues du classeur donnent un jeu valide et identique (seuil « 10 » : un texte)', () => {
    const regles = lignes(
      ...[...aplatir(JEU_REGLES_PAR_DEFAUT)].map(([parametre, valeur]) => ({
        parametre,
        valeur: celluleRegle(valeur),
      })),
    );
    const a = analyse({ REGLES: regles });
    expect(feuille(a, 'REGLES').lignes.flatMap((l) => l.problemes)).toEqual([]);
    expect(a.parametres).toEqual(JEU_REGLES_PAR_DEFAUT);
  });
});

describe('É-27 référentiel (F-02) et salles (F-50)', () => {
  it('cycles, niveaux, filières, spécialités : création, modification, désactivation, références du fichier', () => {
    const a = analyse({
      CYCLES: lignes(
        { code: 'LIC', libelle: 'Licence', libelleEn: 'Bachelor', actif: 'N' },
        { code: 'MAS', libelle: 'Master', libelleEn: null, actif: 'O' },
      ),
      NIVEAUX: lignes(
        { code: 'L1', libelle: 'Licence 1', libelleEn: 'Year 1', cycle: 'LIC', ordre: 1 },
        { code: 'M1', libelle: 'Master 1', libelleEn: null, cycle: 'MAS', ordre: 4 },
        { code: 'L1', libelle: 'Doublon', libelleEn: null, cycle: 'LIC', ordre: 1 },
      ),
      FILIERES: lignes({ code: 'ECO', libelle: 'Économie', libelleEn: null }),
      SPECIALITES: lignes(
        { code: 'MON', libelle: 'Monnaie', libelleEn: null, filiere: 'ECO', actif: null },
        { code: 'XX', libelle: 'Orpheline', libelleEn: null, filiere: 'ZZZ', actif: null },
      ),
    });
    expect(feuille(a, 'CYCLES').lignes.map((l) => l.statut)).toEqual(['DESACTIVATION', 'CREATION']);
    expect(feuille(a, 'NIVEAUX').lignes.map((l) => l.statut)).toEqual(['MODIFICATION', 'CREATION', 'ERREUR']);
    expect(feuille(a, 'NIVEAUX').lignes[0]!.differences).toEqual([
      { champ: 'libelleEn', ancienne: null, nouvelle: 'Year 1' },
    ]);
    expect(feuille(a, 'SPECIALITES').lignes.map((l) => l.statut)).toEqual(['CREATION', 'ERREUR']);
    expect(feuille(a, 'SPECIALITES').lignes[1]!.problemes[0]!.cle).toBe('erreurs.parametrage.referenceInconnue');
  });

  it('niveau rattaché à des formations : le cycle ne change plus ; code mal formé refusé', () => {
    const a = analyse({
      CYCLES: lignes({ code: 'MAS', libelle: 'Master', libelleEn: null, actif: null }),
      NIVEAUX: lignes(
        { code: 'L1', libelle: 'Licence 1', libelleEn: null, cycle: 'MAS', ordre: 1 },
        { code: 'L 2', libelle: 'Licence 2', libelleEn: null, cycle: 'LIC', ordre: 2 },
      ),
    });
    expect(feuille(a, 'NIVEAUX').lignes.map((l) => l.problemes[0]?.cle)).toEqual([
      'erreurs.parametrage.rattachementFige',
      'erreurs.parametrage.codeInvalide',
    ]);
  });

  it('une formation peut s’appuyer sur une spécialité créée dans le même classeur ; un cycle fermé la refuse', () => {
    const base = {
      NIVEAUX: lignes({ code: 'L3', libelle: 'Licence 3', libelleEn: null, cycle: 'LIC', ordre: 3 }),
      SPECIALITES: lignes({ code: 'CCA', libelle: 'Comptabilité', libelleEn: null, filiere: 'SEG', actif: null }),
      FORMATIONS: lignes({ niveau: 'L3', filiere: 'SEG', specialite: 'CCA' }),
    };
    expect(feuille(analyse(base), 'FORMATIONS').lignes[0]!.statut).toBe('CREATION');
    const ferme = analyse({
      ...base,
      CYCLES: lignes({ code: 'LIC', libelle: 'Licence', libelleEn: null, actif: 'N' }),
    });
    expect(feuille(ferme, 'FORMATIONS').lignes[0]!.problemes[0]!.cle).toBe('erreurs.formation.cycleInactif');
  });

  it('salles : clé « nom », capacité entière positive', () => {
    const a = analyse({
      SALLES: lignes(
        { nom: 'Amphi A', capacite: 300 },
        { nom: 'Amphi A', capacite: 250 },
        { nom: 'Salle 2', capacite: 40 },
        { nom: 'Salle 3', capacite: 0 },
      ),
    });
    expect(feuille(a, 'SALLES').lignes.map((l) => l.statut)).toEqual(['INCHANGEE', 'ERREUR', 'CREATION', 'ERREUR']);
    expect(feuille(a, 'SALLES').lignes[3]!.problemes[0]!.cle).toBe('erreurs.parametrage.capacite');
  });
});

describe('É-27 génération et relecture des nouvelles feuilles', () => {
  it('listes déroulantes, dates au format JJ/MM/AAAA, relecture identique', async () => {
    const fichier = await genererClasseur({
      annee: { id: 'a1', libelle: '2001-2002' },
      langue: 'FR',
      listes: {
        niveaux: ['L1'],
        filieres: ['SEG'],
        specialites: [],
        formations: ['L1 SEG'],
        semestres: ['1', '2'],
        modesTd: ['PRESENCE_ET_CC'],
        ouiNon: ['O', 'N'],
        roles: ['RESPONSABLE'],
        profils: ['GS'],
        cycles: ['LIC'],
        typesDocument: ['RELEVE_NOTES'],
        parametresEtablissement: PARAMETRES_ETABLISSEMENT,
      },
      feuilles: [
        { feuille: 'ETABLISSEMENT', lignes: [{ parametre: 'sigleFaculte', valeur: 'FSE' }] },
        { feuille: 'ANNEE', lignes: [{ libelle: '2001-2002', dateDebut: new Date('2001-10-01'), dateFin: null }] },
        { feuille: 'NIVEAUX', lignes: [{ code: 'L1', libelle: 'Licence 1', cycle: 'LIC', ordre: 1 }] },
        { feuille: 'SALLES', lignes: [{ nom: 'Amphi A', capacite: 300 }] },
      ],
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(fichier as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'Lisez-moi',
      'Listes',
      'Établissement',
      'Année',
      'Niveaux',
      'Salles',
    ]);
    const etab = wb.getWorksheet('Établissement')!;
    expect(etab.getCell('A2').dataValidation?.type).toBe('list');
    expect(etab.getCell('A2').dataValidation?.showErrorMessage).toBe(true);
    expect(wb.getWorksheet('Niveaux')!.getCell('D2').dataValidation?.showErrorMessage).toBeFalsy(); // cycle créé dans le fichier
    expect(wb.getWorksheet('Année')!.getCell('C2').numFmt).toBe('dd/mm/yyyy');
    const lu = await lireClasseurParametrage(fichier);
    expect(lu.feuilles.get('SALLES')).toEqual([{ numero: 2, valeurs: { nom: 'Amphi A', capacite: 300 } }]);
    expect(lu.feuilles.get('ETABLISSEMENT')![0]!.valeurs).toEqual({ parametre: 'sigleFaculte', valeur: 'FSE' });
  });
});
