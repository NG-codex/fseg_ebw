// Référentiel des formations (GET /referentiel/*) : listes déroulantes de l'interface, intitulés français et anglais.
import { z } from 'zod';

const base = { id: z.string(), code: z.string(), libelle: z.string(), libelleEn: z.string().nullable() };

export const CycleRefSchema = z.object({ ...base, actif: z.boolean() });
export type CycleRef = z.infer<typeof CycleRefSchema>;

// `actif` : le cycle du niveau est ouvert (un niveau d'un cycle fermé n'accueille ni formation ni inscription).
export const NiveauRefSchema = z.object({ ...base, ordre: z.number().int(), cycle: z.string(), actif: z.boolean() });
export type NiveauRef = z.infer<typeof NiveauRefSchema>;

export const FiliereRefSchema = z.object(base);
export type FiliereRef = z.infer<typeof FiliereRefSchema>;

export const SpecialiteRefSchema = z.object({ ...base, filiere: z.string(), actif: z.boolean() });
export type SpecialiteRef = z.infer<typeof SpecialiteRefSchema>;
