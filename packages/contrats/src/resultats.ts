// Calcul de la session et résultats (I2-07, I2-08 ; É-13, É-14 ; partie 70). Les notes, moyennes et crédits
// circulent en chaînes décimales (« 11.50 », « 6 ») : ils sortent du moteur de calcul et l'interface n'en recalcule
// rien (critère 1 d'É-14).
import { z } from 'zod';
import { EtatSessionSchema } from './evaluations.js';

const versionFacultative = z.number().int().min(1).optional();
const uuid = z.string().uuid();
const decimal = z.string(); // décimal en chaîne, point décimal
const decimalNul = decimal.nullable();

// ── Requêtes

// POST /sessions/{id}/calculer : la version de la session lue par l'interface (concurrence, invariant 10).
export const CalculSessionSchema = z.object({ version: versionFacultative });
// POST /sessions/{id}/rattrapage : création de la session de rattrapage depuis la session normale publiée.
export const RattrapageCreationSchema = z.object({ version: versionFacultative });

// GET /sessions/{id}/resultats : vue « Par matière » ; filtres facultatifs.
export const ResultatsRequeteSchema = z.object({
  formation: uuid.optional(),
  ue: uuid.optional(),
  matiere: uuid.optional(),
});
export type ResultatsRequete = z.infer<typeof ResultatsRequeteSchema>;

// GET /sessions/{id}/resultats/ue : vues « Par UE » et « Semestre » d'une formation.
export const ResultatsUeRequeteSchema = z.object({ formation: uuid, ue: uuid.optional() });
export type ResultatsUeRequete = z.infer<typeof ResultatsUeRequeteSchema>;

// ── Réponses

export const StatutResultatSchema = z.enum(['VALIDE', 'NON_VALIDE', 'ABSENT', 'INCOMPLET']);
export const AcquisitionSchema = z.enum(['NOTE', 'COMPENSATION', 'DISPENSE', 'DECISION_JURY']);

// Anomalie renvoyée par le moteur (NOTE_MANQUANTE, HORS_BAREME, PROGRAMME_NON_VALIDE : bloquantes ;
// REGLE_NON_DEFINIE, MOYENNE_NON_CALCULEE : non bloquantes) ou relevée par le service à la lecture des copies
// (EN_TETE_NON_RATTACHE, SANS_COPIE : non bloquantes). Le libellé vient du catalogue `e13.anomalies.<code>`.
export const AnomalieCalculSchema = z.object({
  code: z.enum([
    'NOTE_MANQUANTE',
    'HORS_BAREME',
    'PROGRAMME_NON_VALIDE',
    'REGLE_NON_DEFINIE',
    'MOYENNE_NON_CALCULEE',
    'EN_TETE_NON_RATTACHE',
    'SANS_COPIE',
  ]),
  bloquante: z.boolean(),
  inscriptionId: z.string().nullable(),
  matricule: z.string().nullable(),
  nomsPrenoms: z.string().nullable(),
  matiereId: z.string().nullable(),
  codeMatiere: z.string().nullable(),
  nombre: z.number().int().nullable(), // copies concernées (anomalies relevées par épreuve)
  detail: z.string(), // détail technique du moteur (français), pour l'administrateur
});
export type AnomalieCalcul = z.infer<typeof AnomalieCalculSchema>;

export const ExecutionResumeSchema = z.object({
  id: z.string(),
  numero: z.number().int(),
  reference: z.string(), // imprimée en pied et dans le cartouche des documents (« référence du calcul »)
  date: z.string(),
  auteur: z.string().nullable(),
});
export type ExecutionResume = z.infer<typeof ExecutionResumeSchema>;

export const ExecutionCalculSchema = ExecutionResumeSchema.extend({
  jeuRegles: z.object({ id: z.string(), numero: z.number().int() }),
  empreinteEntrees: z.string(),
  empreinteSorties: z.string(),
  anomalies: z.array(AnomalieCalculSchema), // non bloquantes (une anomalie bloquante n'enregistre rien)
  inscriptions: z.number().int(),
  resultats: z.number().int(),
});
export type ExecutionCalcul = z.infer<typeof ExecutionCalculSchema>;

const TauxSchema = decimalNul; // pourcentage à deux décimales ; null sans inscrit

// GET /sessions/{id}/suivi (É-13 : complétude, calcul, synthèse, rattrapage).
export const SuiviSessionSchema = z.object({
  sessionId: z.string(),
  etat: EtatSessionSchema,
  type: z.enum(['NORMALE', 'RATTRAPAGE']),
  version: z.number().int(),
  completude: z.object({
    epreuves: z.array(
      z.object({
        epreuveId: z.string(),
        code: z.string(),
        intitule: z.string(),
        copies: z.number().int(), // copies non annulées
        notees: z.number().int(), // note présente
        absentes: z.number().int(),
        sansNote: z.number().int(),
        nonRattachees: z.number().int(), // en-têtes au matricule inconnu (ignorés par le calcul)
        sansCopie: z.number().int(), // inscrits à la matière sans copie (comptés absents)
        tdManquants: z.number().int(), // inscrits à une matière avec TD sans note de TD
      }),
    ),
    anomalies: z.number().int(), // total : copies sans note + TD manquants
  }),
  calcul: ExecutionCalculSchema.nullable(), // dernière exécution
  executions: z.array(ExecutionResumeSchema), // toutes, de la plus récente à la plus ancienne
  synthese: z.array(
    z.object({
      matiereId: z.string(),
      code: z.string(),
      intitule: z.string(),
      formation: z.string(),
      inscrits: z.number().int(),
      valides: z.number().int(),
      nonValides: z.number().int(),
      absents: z.number().int(),
      tauxReussite: TauxSchema,
    }),
  ),
  // Session normale calculée : admis au rattrapage (RG-11), par matière (seulement les matières concernées).
  rattrapage: z
    .object({
      etudiants: z.number().int(),
      matieres: z.number().int(), // codes de matière distincts : une épreuve par code
      parMatiere: z.array(z.object({ code: z.string(), intitule: z.string(), etudiants: z.number().int() })),
      sessionRattrapageId: z.string().nullable(),
    })
    .nullable(),
});
export type SuiviSession = z.infer<typeof SuiviSessionSchema>;

export const TrancheSchema = z.object({
  min: decimal,
  max: decimal,
  maxInclus: z.boolean(),
  effectif: z.number().int(),
  pourcentage: decimal,
  effectifCumule: z.number().int(),
  pourcentageCumule: decimal,
});

// Statistiques du moteur (RG-28) : inscrits, présents, validés, répartition par tranches.
export const StatistiqueResultatsSchema = z.object({
  referenceId: z.string(),
  inscrits: z.number().int(),
  presents: z.number().int(),
  valides: z.number().int(),
  tauxReussite: TauxSchema,
  tranches: z.array(TrancheSchema),
});

const decisionSchema = z.object({ id: z.string(), dateJury: z.string(), motif: z.string() }).nullable();

// GET /sessions/{id}/resultats (É-14, « Par matière »).
export const ResultatsMatiereSchema = z.object({
  execution: ExecutionResumeSchema.nullable(), // null : session pas encore calculée
  matieres: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      intitule: z.string(),
      credits: decimal,
      avecTd: z.boolean(),
      ue: z.object({ id: z.string(), code: z.string(), intitule: z.string() }),
      formation: z.object({ id: z.string(), intitule: z.string() }),
    }),
  ),
  lignes: z.array(
    z.object({
      inscriptionId: z.string(),
      matricule: z.string(),
      nomsPrenoms: z.string(),
      redoublant: z.boolean(),
      formationId: z.string(),
      matiereId: z.string(),
      typeLigne: z.enum(['COURANTE', 'REPRISE', 'DETTE']).nullable(),
      dispensee: z.boolean(),
      numeroAnonymat: z.string().nullable(),
      noteTd: decimalNul,
      noteTpe: decimalNul,
      noteExamen: decimalNul,
      noteExamenDeliberee: decimalNul,
      noteCalculee: decimalNul,
      noteDeliberee: decimalNul, // non nulle seulement si une décision du jury l'a changée (RG-13)
      decision: decisionSchema, // décision du jury appliquée (infobulle « Décision du jury du … »)
      statut: StatutResultatSchema.nullable(),
      credits: decimalNul,
      creditsAcquis: decimalNul,
      acquisition: AcquisitionSchema.nullable(),
      cote: z.string().nullable(),
      mention: z.string().nullable(), // dans la langue de l'utilisateur
      mentionRattrapage: z.string().nullable(), // « (R) »
      retenue: z.boolean(), // résultats retenus (RG-30) : badge « Résultats retenus — paiement » (usage interne)
    }),
  ),
  statistiques: z.array(StatistiqueResultatsSchema), // une par matière affichée
});
export type ResultatsMatiere = z.infer<typeof ResultatsMatiereSchema>;

// GET /sessions/{id}/resultats/ue (É-14, « Par UE » et « Semestre »).
export const ResultatsUeSchema = z.object({
  execution: ExecutionResumeSchema.nullable(),
  formation: z.object({ id: z.string(), intitule: z.string() }),
  regleNonDefinie: z.boolean(), // RG-12 (Q7) : passage non calculé, colonne des crédits de l'année masquée
  ues: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      intitule: z.string(),
      credits: decimal,
      matieres: z.array(z.object({ id: z.string(), code: z.string(), intitule: z.string(), credits: decimal })),
    }),
  ),
  lignes: z.array(
    z.object({
      inscriptionId: z.string(),
      matricule: z.string(),
      nomsPrenoms: z.string(),
      retenue: z.boolean(),
      ues: z.array(
        z.object({
          ueId: z.string(),
          moyenneCalculee: decimalNul,
          moyenneDeliberee: decimalNul,
          cote: z.string().nullable(),
          credits: decimalNul,
          creditsAcquis: decimalNul,
          statut: StatutResultatSchema.nullable(),
          parDecisionJury: z.boolean(),
          matieres: z.array(
            z.object({
              matiereId: z.string(),
              noteCalculee: decimalNul,
              noteDeliberee: decimalNul,
              statut: StatutResultatSchema.nullable(),
              acquisition: AcquisitionSchema.nullable(),
              compensee: z.boolean(), // acquise par compensation : « (C) »
              mentionRattrapage: z.string().nullable(),
            }),
          ),
        }),
      ),
      semestre: z
        .object({
          moyenneCalculee: decimalNul,
          moyenneDeliberee: decimalNul,
          mgp: decimalNul,
          cote: z.string().nullable(),
          credits: decimalNul,
          creditsAcquis: decimalNul,
          statut: StatutResultatSchema.nullable(),
          rang: z.number().int().nullable(),
        })
        .nullable(),
      annee: z.object({ creditsCalcules: decimalNul, creditsAcquis: decimalNul }).nullable(),
    }),
  ),
  statistiques: z.array(StatistiqueResultatsSchema), // une par UE
});
export type ResultatsUe = z.infer<typeof ResultatsUeSchema>;

// GET /sessions/{id}/resultats/credits (É-15) : statistiques annuelles des crédits d'une formation (RG-28), document
// de préparation du jury pour une décision CREDITS_ANNUELS ; crédits calculés, avant délibération.
export const StatistiquesCreditsRequeteSchema = z.object({ formation: uuid });
export type StatistiquesCreditsRequete = z.infer<typeof StatistiquesCreditsRequeteSchema>;
export const StatistiquesCreditsSchema = z.object({
  execution: ExecutionResumeSchema.nullable(),
  formation: z.object({ id: z.string(), intitule: z.string() }),
  // null : session du semestre 1 (pas de bilan de l'année), pas encore calculée, ou calculée avant le 23/12/2026
  // (une seule fiche pour toute la session : un nouveau calcul la répartit par formation).
  statistique: StatistiqueResultatsSchema.nullable(),
});
export type StatistiquesCredits = z.infer<typeof StatistiquesCreditsSchema>;
