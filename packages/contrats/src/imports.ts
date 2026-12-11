// Assistant d'import (É-05, contrat de l'interface § 2.4).
import { z } from 'zod';

// Types d'import disponibles dans cette version (ETUDIANTS en phase 1 ; NOTES_TD et MAQUETTE ensuite).
export const TypeImportDisponibleSchema = z.enum(['ETUDIANTS']);
export type TypeImportDisponible = z.infer<typeof TypeImportDisponibleSchema>;

export const DepotImportSchema = z.object({
  type: z.string(),
  annee: z.string().uuid().optional(),
});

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
