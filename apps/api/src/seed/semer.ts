// Jeu de données de développement (tâche I0-03, `pnpm db:seed`). Idempotent : chaque élément est retrouvé par sa
// clé métier (code, matricule, identifiant, n° de reçu…) et créé seulement s'il manque ; une seconde exécution
// ne change rien. Tout est écrit dans une seule transaction : en cas d'erreur, la base reste inchangée.
// Données FICTIVES uniquement ; le lanceur (index.ts) refuse de s'exécuter en production.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JeuReglesSchema } from '@fseg/contrats';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { hacherMotDePasse } from '../comptes/mot-de-passe.js';
import { DERNIERS_NUMEROS, etudiantsFictifs, type EtudiantFictif } from './etudiants.js';
import { lireHabilitations } from './habilitations.js';
import { JEU_REGLES_PAR_DEFAUT } from './jeu-regles-defaut.js';
import { CYCLES, FILIERES, MAQUETTES, NIVEAUX, SPECIALITES, type MaquetteSource } from './referentiel.js';

type Tx = Prisma.TransactionClient;

export const ANNEE = '2026-2027';
const BANQUE = 'CCA Bank';

export interface OptionsSemis {
  racine: string; // racine du dépôt (docs/habilitations.yaml, docs/referentiel/…)
  motDePasse: string; // mot de passe commun des comptes de développement
}

export interface BilanSemis {
  utilisateurs: number;
  formations: number;
  ues: number;
  matieres: number;
  etudiants: number;
  paiements: number;
}

export async function semer(prisma: PrismaClient, options: OptionsSemis): Promise<BilanSemis> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Le jeu de données de développement ne se charge jamais en production (NODE_ENV=production).');
  }
  const habilitations = lireHabilitations(options.racine);
  const maquettes = JSON.parse(
    readFileSync(join(options.racine, 'docs/referentiel/maquettes-2025-2026.json'), 'utf8'),
  ) as MaquetteSource[];
  const parametres = JeuReglesSchema.parse(JEU_REGLES_PAR_DEFAUT); // jeu de règles invalide = semis refusé

  // Hachages calculés avant la transaction (argon2id prend quelques dizaines de millisecondes chacun).
  const hachages = new Map<string, string>();
  for (const profil of habilitations.profils) hachages.set(profil, await hacherMotDePasse(options.motDePasse));

  return prisma.$transaction(
    async (tx) => {
      const utilisateurs = await semerUtilisateurs(tx, habilitations, hachages);
      // Auteur et valideur de chaque opération : le profil qui a le droit dans habilitations.yaml (jamais un code en dur).
      const par = (fonction: string, droit: 'E' | 'V') =>
        utilisateurs.get(habilitations.profilAyantDroit(fonction, droit))!;

      const annee = await trouverOuCreer(
        () => tx.anneeAcademique.findUnique({ where: { libelle: ANNEE } }),
        () =>
          tx.anneeAcademique.create({
            data: { libelle: ANNEE, dateDebut: new Date('2026-10-01'), dateFin: new Date('2027-09-30') },
          }),
      );

      await semerEtablissement(tx, par('F-57', 'E'), par('F-57', 'V'));
      await semerJeuRegles(tx, annee.id, parametres, par('F-05', 'E'), par('F-05', 'V'));
      const structure = await semerStructure(tx);
      const formations = await semerMaquettes(tx, annee.id, maquettes, structure);
      await semerCampagne(tx, annee.id, structure, par('F-66', 'E'));
      const paiements = await semerEtudiants(tx, formations, par('F-11', 'E'), par('F-13', 'V'), par('F-61', 'V'));

      return {
        utilisateurs: utilisateurs.size,
        formations: formations.size,
        ues: await tx.ue.count({ where: { formation: { anneeId: annee.id } } }),
        matieres: await tx.matiere.count({ where: { ue: { formation: { anneeId: annee.id } } } }),
        etudiants: await tx.etudiant.count({
          where: { matricule: { in: etudiantsFictifs().map((e) => e.matricule) } },
        }),
        paiements,
      };
    },
    { timeout: 120_000 },
  );
}

export async function trouverOuCreer<T>(trouver: () => Promise<T | null>, creer: () => Promise<T>): Promise<T> {
  return (await trouver()) ?? (await creer());
}

// Un compte par profil de habilitations.yaml : identifiant « <profil en minuscules>.dev ».
async function semerUtilisateurs(
  tx: Tx,
  habilitations: ReturnType<typeof lireHabilitations>,
  hachages: Map<string, string>,
): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const profil of habilitations.profils) {
    const identifiant = `${profil.toLowerCase()}.dev`;
    const u = await trouverOuCreer(
      () => tx.utilisateur.findUnique({ where: { identifiant } }),
      () =>
        tx.utilisateur.create({
          data: {
            identifiant,
            nom: habilitations.libelle(profil).toUpperCase(),
            prenoms: 'Compte de développement',
            motDePasseHash: hachages.get(profil)!,
            doitChangerMotDePasse: false, // comptes de développement : connexion directe
          },
        }),
    );
    ids.set(profil, u.id);
  }
  // Affectations : un profil par compte ; celles de validation_affectation sont validées par le profil qui a V sur F-53.
  const valideur = ids.get(habilitations.profilAyantDroit('F-53', 'V'))!;
  for (const [profil, utilisateurId] of ids) {
    await tx.affectationRole.upsert({
      where: { utilisateurId_profil: { utilisateurId, profil } },
      update: {},
      create: {
        utilisateurId,
        profil,
        valideDu: new Date('2026-10-01'),
        valideParId: habilitations.aValider.has(profil) ? valideur : null,
      },
    });
  }
  return ids;
}

// Exportée pour les jeux d'essai des tests, qui ont besoin d'une version de l'établissement en vigueur (éditions).
export async function semerEtablissement(tx: Tx, auteur: string, valideur: string): Promise<void> {
  await tx.etablissement.upsert({
    where: { numero: 1 },
    update: {},
    create: {
      numero: 1,
      statut: 'VALIDEE',
      nomUniversiteFr: "Université d'Ebolowa",
      nomUniversiteEn: 'University of Ebolowa',
      nomFaculteFr: 'Faculté des sciences économiques et de gestion',
      nomFaculteEn: 'Faculty of Economics and Management',
      sigleUniversite: 'UEB',
      sigleFaculte: 'FSEG',
      lignesEnteteFr: [
        'RÉPUBLIQUE DU CAMEROUN',
        'Paix – Travail – Patrie',
        "UNIVERSITÉ D'EBOLOWA",
        'FACULTÉ DES SCIENCES ÉCONOMIQUES ET DE GESTION',
      ],
      lignesEnteteEn: [
        'REPUBLIC OF CAMEROON',
        'Peace – Work – Fatherland',
        'UNIVERSITY OF EBOLOWA',
        'FACULTY OF ECONOMICS AND MANAGEMENT',
      ],
      origineTraductions: {},
      coordonneesEntete: 'BP 118 Ebolowa | Tél. 000 000 000 (fictif) | Email : fseg@exemple.cm (fictif)',
      signataires: {},
      lignesPiedFr: [],
      lignesPiedEn: [],
      mentionsPiedParType: {},
      elementsPied: {
        pagination: { actif: true, position: 'DROITE' },
        dateEdition: { actif: true, position: 'GAUCHE' },
        referenceCalcul: { actif: true, position: 'GAUCHE' },
        versionEntete: { actif: true, position: 'CENTRE' },
        empreinte: { actif: false, position: 'DROITE' },
      },
      dateEffet: new Date('2026-10-01'),
      enVigueur: true,
      creeParId: auteur,
      valideParId: valideur,
      valideLe: new Date('2026-10-01'),
    },
  });
}

async function semerJeuRegles(
  tx: Tx,
  anneeId: string,
  parametres: unknown,
  auteur: string,
  valideur: string,
): Promise<void> {
  await tx.jeuRegles.upsert({
    where: { anneeId_version: { anneeId, version: 1 } },
    update: {},
    create: {
      anneeId,
      version: 1,
      parametres: parametres as Prisma.InputJsonValue,
      dateEffet: new Date('2026-10-01'),
      statut: 'VALIDE',
      creeParId: auteur,
      valideParId: valideur,
      valideLe: new Date('2026-10-01'),
    },
  });
}

interface Structure {
  niveaux: Map<string, string>;
  filieres: Map<string, string>;
  specialites: Map<string, string>;
}

async function semerStructure(tx: Tx): Promise<Structure> {
  const cycles = new Map<string, string>();
  for (const c of CYCLES) {
    const { code, ...donnees } = c;
    cycles.set(code, (await tx.cycle.upsert({ where: { code }, update: {}, create: { code, ...donnees } })).id);
  }
  const niveaux = new Map<string, string>();
  for (const n of NIVEAUX) {
    const { code, cycle, ...donnees } = n;
    const cree = await tx.niveau.upsert({
      where: { code },
      update: {},
      create: { code, ...donnees, cycleId: cycles.get(cycle)! },
    });
    niveaux.set(code, cree.id);
  }
  const filieres = new Map<string, string>();
  for (const f of FILIERES) {
    filieres.set(f.code, (await tx.filiere.upsert({ where: { code: f.code }, update: {}, create: { ...f } })).id);
  }
  const specialites = new Map<string, string>();
  for (const s of SPECIALITES) {
    const cree = await tx.specialite.upsert({
      where: { code: s.code },
      update: {},
      create: { code: s.code, libelle: s.libelle, filiereId: filieres.get(s.filiere)! },
    });
    specialites.set(s.code, cree.id);
  }
  return { niveaux, filieres, specialites };
}

// Formations de l'année, clé « <niveau>|<spécialité ou -> » → id.
async function semerMaquettes(
  tx: Tx,
  anneeId: string,
  maquettes: MaquetteSource[],
  structure: Structure,
): Promise<Map<string, string>> {
  const formations = new Map<string, string>();
  for (const m of maquettes) {
    const rattachement = MAQUETTES[m.fichier];
    if (!rattachement) throw new Error(`Maquette sans rattachement dans referentiel.ts : ${m.fichier}`);
    const niveauId = structure.niveaux.get(rattachement.niveau)!;
    const filiereId = structure.filieres.get(rattachement.filiere)!;
    const specialiteId = rattachement.specialite ? structure.specialites.get(rattachement.specialite)! : null;
    // Unicité (année, niveau, filière, spécialité) avec spécialité nulle : recherche explicite (index partiel C7).
    const formation = await trouverOuCreer(
      () => tx.formation.findFirst({ where: { anneeId, niveauId, filiereId, specialiteId } }),
      () => tx.formation.create({ data: { anneeId, niveauId, filiereId, specialiteId } }),
    );
    formations.set(`${rattachement.niveau}|${rattachement.specialite ?? '-'}`, formation.id);

    for (const u of m.ues) {
      const ue = await tx.ue.upsert({
        where: { formationId_code: { formationId: formation.id, code: u.code } },
        update: {},
        create: {
          formationId: formation.id,
          code: u.code,
          intitule: u.intitule,
          semestre: rattachement.uesSemestre2.includes(u.code) ? 2 : 1, // A CONFIRMER (Q54)
          credits: String(u.credits), // crédits déclarés par la maquette (TDV3412 : 5, ses matières 7 — signalé par la FSEG, Q55)
        },
      });
      for (const mat of u.matieres) {
        await tx.matiere.upsert({
          where: { ueId_code: { ueId: ue.id, code: mat.code } },
          update: {},
          create: {
            ueId: ue.id,
            code: mat.code,
            intitule: mat.intitule,
            credits: String(mat.credits),
            poidsEe: mat.ee, // RG-02 : pondération propre à la matière
            poidsTd: mat.td,
            poidsTpe: mat.tpe,
            avecTd: mat.td > 0, // RG-03
          },
        });
      }
    }
  }
  return formations;
}

async function semerCampagne(tx: Tx, anneeId: string, structure: Structure, auteur: string): Promise<void> {
  const ouverts = [
    { niveauId: structure.niveaux.get('L1')!, filiereId: structure.filieres.get('SEG')! },
    ...SPECIALITES.flatMap((s) =>
      ['L3', 'M1'].map((n) => ({
        niveauId: structure.niveaux.get(n)!,
        filiereId: structure.filieres.get(s.filiere)!,
        specialiteId: structure.specialites.get(s.code)!,
      })),
    ),
  ];
  await tx.campagnePreinscription.upsert({
    where: { anneeId },
    update: {},
    create: {
      anneeId,
      dateOuverture: new Date('2026-07-01'),
      dateFermeture: new Date('2026-10-31'),
      niveauxOuverts: ouverts,
      // Pièces fondamentales : sans elles le dossier reste INCOMPLET ; complémentaires : « à compléter » (Q41).
      piecesExigees: [
        { type: 'FICHE_PREINSCRIPTION', libelle: 'Fiche de préinscription', obligatoire: true, fondamentale: true },
        { type: 'RECU_BANCAIRE', libelle: 'Reçu bancaire de préinscription', obligatoire: true, fondamentale: true },
        { type: 'ACTE_NAISSANCE', libelle: 'Copie de l’acte de naissance', obligatoire: true, fondamentale: true },
        {
          type: 'DIPLOME',
          libelle: 'Diplôme ou relevé de notes du baccalauréat',
          obligatoire: true,
          fondamentale: true,
        },
        { type: 'PHOTO', libelle: 'Photo d’identité', obligatoire: true, fondamentale: false },
      ],
      formatMatricule: '{AA}EM{NNNN}{X}', // RG-34
      ouverte: true,
      creeParId: auteur,
    },
  });
  // Compteur des matricules : jamais en dessous du dernier numéro déjà utilisé (aucun doublon, RG-34).
  for (const [cle, dernier] of Object.entries(DERNIERS_NUMEROS)) {
    const c = await tx.compteurMatricule.upsert({ where: { cle }, update: {}, create: { cle, dernier } });
    if (c.dernier < dernier) await tx.compteurMatricule.update({ where: { cle }, data: { dernier } });
  }
}

// Étudiants, inscriptions de l'année, paiements et moratoires. Renvoie le nombre de paiements du jeu.
async function semerEtudiants(
  tx: Tx,
  formations: Map<string, string>,
  agent: string,
  valideurAnnulation: string,
  valideurMoratoire: string,
): Promise<number> {
  let paiements = 0;
  await semerPiecesMoratoire(tx, agent);
  for (const e of etudiantsFictifs()) {
    const etudiant = await tx.etudiant.upsert({
      where: { matricule: e.matricule },
      update: {},
      create: {
        matricule: e.matricule,
        noms: e.noms,
        prenoms: e.prenoms,
        sexe: e.sexe,
        dateNaissance: e.dateNaissance,
        lieuNaissance: e.lieuNaissance,
        nationalite: 'Camerounaise',
        origine: 'IMPORT', // reprise de données : pas de dossier de préinscription dans l'application
      },
    });
    const formationId = formations.get(`${e.niveau}|${e.specialite ?? '-'}`)!;
    const inscription = await tx.inscription.upsert({
      where: { etudiantId_anneeLibelle: { etudiantId: etudiant.id, anneeLibelle: ANNEE } },
      update: {},
      create: {
        etudiantId: etudiant.id,
        formationId,
        anneeLibelle: ANNEE,
        fraisMedicaux: !e.fraisMedicauxPayes ? 'NON_PAYES' : e.ancien ? 'PAYES' : 'PAYES_PREINSCRIPTION', // RG-52
      },
    });
    paiements += await semerPaiements(tx, e, inscription.id, agent, valideurAnnulation);
    if ('moratoire' in e.paiement)
      await semerMoratoire(tx, e, inscription.id, agent, e.paiement.moratoire === 'VALIDE' ? valideurMoratoire : null);
  }
  return paiements;
}

// Reçus d'un étudiant (droits, frais médicaux d'un ancien) : réutilisé par le jeu d'essai (essai.ts).
export async function semerPaiements(
  tx: Tx,
  e: Pick<EtudiantFictif, 'matricule' | 'paiement' | 'ancien' | 'fraisMedicauxPayes'>,
  inscriptionId: string,
  agent: string,
  valideur: string,
): Promise<number> {
  const recus: {
    nature: 'DROITS_UNIVERSITAIRES' | 'FRAIS_MEDICAUX';
    montant: number;
    tranche: number;
    annule: boolean;
  }[] = e.paiement.droits.map((montant, k) => ({
    nature: 'DROITS_UNIVERSITAIRES',
    montant,
    tranche: k + 1,
    annule: 'annule' in e.paiement && e.paiement.annule === k,
  }));
  if (e.ancien && e.fraisMedicauxPayes)
    recus.push({ nature: 'FRAIS_MEDICAUX', montant: 3000, tranche: 1, annule: false });

  for (const [k, r] of recus.entries()) {
    const numeroRecu = `DEV-${e.matricule}-${k + 1}`;
    await tx.paiement.upsert({
      where: { banque_numeroRecu: { banque: BANQUE, numeroRecu } },
      update: {},
      create: {
        inscriptionId,
        nature: r.nature,
        tranche: r.tranche,
        montant: r.montant,
        datePaiement: new Date(Date.UTC(2026, 9, 5 + k)),
        numeroRecu,
        banque: BANQUE,
        saisiParId: agent,
        ...(r.annule
          ? {
              statut: 'ANNULE' as const,
              motifAnnulation: 'Reçu saisi deux fois (cas d’essai E11)',
              annuleParId: agent,
              valideAnnulationParId: valideur,
            }
          : {}),
      },
    });
  }
  return recus.length;
}

// Pièces du dossier de moratoire (RG-61, F-80) : liste de démonstration, paramétrable ensuite par la scolarité.
const PIECES_MORATOIRE = [
  ['Lettre de demande adressée au Doyen', 'Request letter to the Dean'],
  ["Copie de la carte nationale d'identité", 'Copy of the national identity card'],
  ['Reçu de la première tranche des droits', 'Receipt of the first instalment of fees'],
  ['Justificatif de la situation invoquée', 'Proof of the situation stated'],
] as const;

async function semerPiecesMoratoire(tx: Tx, agent: string): Promise<void> {
  for (const [ordre, [libelle, libelleEn]] of PIECES_MORATOIRE.entries())
    await trouverOuCreer(
      () => tx.pieceMoratoire.findFirst({ where: { libelle } }),
      () => tx.pieceMoratoire.create({ data: { libelle, libelleEn, ordre, creeParId: agent } }),
    );
}

export async function semerMoratoire(
  tx: Tx,
  e: Pick<EtudiantFictif, 'matricule'>,
  inscriptionId: string,
  agent: string,
  valideur: string | null,
): Promise<void> {
  const referenceDecision = `DEV/DOYEN/2026/${e.matricule}`;
  const reference = `FSEG-MOR-2026-${e.matricule}`; // référence de démonstration, unique par étudiant fictif
  await trouverOuCreer(
    () => tx.moratoire.findFirst({ where: { inscriptionId, referenceDecision } }),
    () =>
      tx.moratoire.create({
        data: {
          inscriptionId,
          reference,
          referenceDecision,
          dateDecision: new Date('2026-10-15'),
          echeance: new Date('2026-12-31'),
          montantDiffere: 25000,
          semestres: [1],
          saisiParId: agent,
          valideParId: valideur, // RG-29 : sans effet avant la validation
          valideLe: valideur ? new Date('2026-10-16') : null,
        },
      }),
  );
}
