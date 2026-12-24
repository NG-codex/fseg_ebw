// Assistant d'import (É-05, contrat de l'interface § 2.4).
import { z } from 'zod';
import { RapportParametrageSchema } from './parametrage-fichier.js';

// Types d'import disponibles dans cette version (ETUDIANTS, NOTES_TD, PARAMETRAGE avec I1-13, ACQUIS_HISTORIQUES avec
// I1-12 ; MAQUETTE ensuite).
export const TypeImportDisponibleSchema = z.enum([
  'ETUDIANTS',
  'NOTES_TD',
  'ACQUIS_HISTORIQUES',
  'ARRIERES',
  'PARAMETRAGE',
]);
export type TypeImportDisponible = z.infer<typeof TypeImportDisponibleSchema>;

export const DepotImportSchema = z.object({
  type: z.string(),
  annee: z.string().uuid().optional(),
  matiere: z.string().uuid().optional(), // NOTES_TD : matière dont le fichier porte les notes (obligatoire)
});

// Modèle téléchargeable : pour NOTES_TD, fichier pré-rempli de la matière (RG-51).
export const ModeleImportRequeteSchema = z.object({ matiere: z.string().uuid().optional() });

// Correspondance des colonnes : indice de la colonne du fichier → champ attendu.
export const CorrespondanceSchema = z.object({
  correspondance: z.record(z.string().regex(/^\d+$/), z.string()),
});

export const ListeImportsRequeteSchema = z.object({
  type: z.string().optional(),
  statut: z.enum(['ANALYSE', 'VALIDE', 'ABANDONNE']).optional(),
});

export const LotImportVueSchema = z.object({
  id: z.string(),
  type: TypeImportDisponibleSchema,
  matiereId: z.string().nullable(), // NOTES_TD
  nomFichier: z.string(),
  statut: z.enum(['ANALYSE', 'VALIDE', 'ABANDONNE']),
  auteur: z.string(),
  creeLe: z.string(),
  valideLe: z.string().nullable(),
  lignes: z.number().int(),
  acceptees: z.number().int(),
  rejetees: z.number().int(),
  entetes: z.array(z.string()),
  correspondance: z.record(z.string(), z.string()),
  champsAttendus: z.array(z.object({ champ: z.string(), obligatoire: z.boolean(), libelle: z.string() })),
  manquants: z.array(z.string()), // champs obligatoires qu'aucune colonne n'alimente (libellés traduits)
  tacheId: z.string().nullable(), // analyse et import synchrones en phase 1 (fichiers de 10 Mo au plus)
  parametrage: RapportParametrageSchema.nullable(), // type PARAMETRAGE : rapport par feuille (É-27) ; null sinon
  details: z.array(
    z.object({
      ligne: z.number().int(),
      statut: z.enum(['ACCEPTEE', 'REJETEE']),
      apercu: z.object({
        matricule: z.string().nullable(),
        noms: z.string().nullable(),
        prenoms: z.string().nullable(),
        dateNaissance: z.string().nullable(),
        niveau: z.string().nullable(),
        specialite: z.string().nullable(),
        // ETUDIANTS : statut lu dans le fichier, ou celui que l'inscription aura (null si non reconnu)
        statutInscription: z.enum(['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL']).nullable().optional(),
        // NOTES_TD : valeurs lues (chaînes décimales), note de TD recalculée
        notesTd: z
          .object({
            presenceParticipation: z.string().nullable(),
            controleContinu: z.string().nullable(),
            total: z.string().nullable(),
          })
          .nullable()
          .optional(),
        // ACQUIS_HISTORIQUES : valeurs lues de l'acquis (niveau UE ou MATIERE, note retenue en chaîne décimale)
        acquis: z
          .object({
            niveau: z.string().nullable(),
            code: z.string().nullable(),
            anneeLibelle: z.string().nullable(),
            noteFinale: z.string().nullable(),
            resultat: z.string().nullable().optional(), // V : acquis ; NV : dette (RG-22) ou reprise d'office
            creditsAcquis: z.string().nullable(),
            referencePv: z.string().nullable(),
          })
          .nullable()
          .optional(),
        // ARRIERES : année due, déjà payé et reste dû, en FCFA (RG-42)
        arriere: z
          .object({
            anneeLibelle: z.string().nullable(),
            paye: z.number().int().nullable(),
            montantDu: z.number().int().nullable(),
          })
          .nullable()
          .optional(),
      }),
      motifs: z.array(z.string()), // messages traduits
      avertissements: z.array(z.string()),
      differences: z.array(
        z.object({ champ: z.string(), ancienne: z.unknown(), nouvelle: z.unknown(), appliquee: z.boolean() }),
      ),
    }),
  ),
});
export type LotImportVue = z.infer<typeof LotImportVueSchema>;
