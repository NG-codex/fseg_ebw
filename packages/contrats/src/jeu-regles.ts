// Schéma du jeu de règles d'une année (JeuRegles.parametres), docs/regles-de-gestion.md § 1.
// Les notes, seuils et points sont transmis en chaînes décimales (« 10 », « 9.5 ») pour ne jamais passer par un
// nombre à virgule flottante ; le moteur de calcul les convertit en Decimal. Les montants sont des FCFA entiers.
// Les messages d'erreur sont des clés des catalogues fr.json / en.json (invariant 15), jamais du texte.
import { z } from 'zod';

const ERR = 'erreurs.jeuRegles';

// Décimal positif d'au plus deux décimales, en chaîne : « 10 », « 9.5 », « 13.75 ».
const DECIMAL = /^(0|[1-9]\d*)(\.\d{1,2})?$/;

// Valeur en centièmes, entière et exacte (au plus deux décimales) : sert aux comparaisons de bornes.
function centiemes(valeur: string): number {
  const [entier = '0', decimales = ''] = valeur.split('.');
  return Number.parseInt(entier, 10) * 100 + Number.parseInt(`${decimales}00`.slice(0, 2), 10);
}

const decimal = z.string().regex(DECIMAL, `${ERR}.decimalInvalide`);
const note = decimal.refine((v) => centiemes(v) <= 2000, `${ERR}.noteHorsBareme`); // note sur 20
const seuil = decimal.refine((v) => centiemes(v) <= 2000, `${ERR}.seuilHorsBornes`); // seuil de validation sur 20 (É-04 critère 1)
const points = decimal.refine((v) => centiemes(v) <= 400, `${ERR}.pointsHorsBareme`); // points de cote sur 4
const montant = z.number().int().nonnegative(); // FCFA

// Bornes strictement croissantes commençant à 0 (tranches de RG-28).
const tranches = z
  .array(decimal)
  .min(2)
  .refine(
    (t) => t[0] === '0' && t.every((v, i) => i === 0 || centiemes(v) > centiemes(t[i - 1]!)),
    `${ERR}.tranchesOrdre`,
  );

// RG-27 : tranche de la grille de notation. La tranche d'une note est celle du plus grand minimum ≤ note.
const TrancheGrilleSchema = z.strictObject({
  min: note,
  cote: z.string().min(1),
  points,
  mentionFr: z.string().min(1),
  mentionEn: z.string().min(1),
  abrege: z.string().min(1),
});

// Liste ordonnée par minimum croissant, commençant à 0 : couvre [0 ; 20] sans trou ni chevauchement.
const grilleNotation = z
  .array(TrancheGrilleSchema)
  .min(1)
  .superRefine((grille, ctx) => {
    if (grille[0]?.min !== '0') ctx.addIssue({ code: 'custom', message: `${ERR}.grilleDebut` });
    for (let i = 1; i < grille.length; i++) {
      if (centiemes(grille[i]!.min) <= centiemes(grille[i - 1]!.min)) {
        ctx.addIssue({ code: 'custom', message: `${ERR}.grilleOrdre`, path: [i, 'min'] });
      }
    }
  });

const seuilsDroits = z.strictObject({ semestre1Min: montant, semestre2Min: montant });

export const JeuReglesSchema = z
  .strictObject({
    td: z.strictObject({
      presenceMax: z.number().int().positive(), // RG-01 : présence et participation (sur 8)
      controleContinuMax: z.number().int().positive(), // RG-01 : contrôle continu (sur 12)
      ccSeulMax: z.number().int().positive(), // RG-01, mode CC_SEUL (sur 20)
    }),
    ponderation: z.literal('PAR_MATIERE'), // RG-02 : %EE / %TD / %TPE portés par chaque matière
    matiereSansTd: z.literal('NOTE_EXAMEN'), // RG-03
    arrondi: z.strictObject({ decimales: z.number().int().min(0).max(4), mode: z.literal('HALF_UP') }), // RG-04
    grilleNotation, // RG-27
    seuilValidation: z.strictObject({ matiere: seuil, ue: seuil }), // RG-05
    ponderationUe: z.enum(['CREDITS', 'COEFFICIENTS']), // RG-05, Q25
    validation: z.literal('UE_AVEC_COMPENSATION'), // RG-05
    statistiques: z.strictObject({ tranchesNotes: tranches, tranchesCredits: tranches }), // RG-28
    retenue: z.strictObject({ seuilPublication: z.literal('DROITS_ANNUELS'), pvJuryInclutRetenus: z.boolean() }), // RG-30
    absenceExamen: z.literal('NON_VALIDE_SANS_NOTE'), // RG-06
    rattrapage: z.strictObject({
      eligibles: z.literal('MATIERES_NON_VALIDEES'),
      remplace: z.literal('EXAMEN'), // RG-11 ; note SR inférieure : A CONFIRMER (Q6-bis)
      conserveTd: z.boolean(),
    }),
    droitsUniversitaires: z.strictObject({
      semestre1Min: montant, // RG-08
      semestre2Min: montant, // RG-09
      total: montant,
      cumul: z.boolean(),
    }),
    fraisPreinscription: z.strictObject({
      bordereau: montant,
      dontPreinscription: montant,
      dontFraisMedicaux: montant,
    }), // RG-37
    fraisMedicaux: z.strictObject({ nouveau: montant, ancien: montant }), // RG-52
    classement: z.strictObject({
      exAequo: z.literal('MEME_RANG_ORDRE_ALPHABETIQUE'),
      ordre: z.enum(['DECROISSANT', 'CROISSANT']),
    }), // RG-17
    deliberation: z.strictObject({
      sessions: z.array(z.enum(['NORMALE', 'RATTRAPAGE'])),
      individuelles: z.boolean(),
    }), // RG-10, RG-13
    mentionRattrapage: z.string().min(1), // RG-23b
    arrieres: z.strictObject({ reportes: z.boolean(), bloqueInscription: z.boolean() }), // RG-42
    saisieTdParEnseignant: z.boolean(), // Q13
    delaiRequetesJours: z.number().int().nonnegative(),
    capitalisation: z.null(), // RG-12 BLOQUÉE (Q7) : aucun paramètre tant que la règle n'est pas fixée
    redoublement: z.strictObject({
      conserveAcquis: z.enum(['AUCUN', 'UE', 'UE_ET_MATIERE']), // RG-20
      tdMatiereReprise: z.enum(['CONSERVE', 'REFAIT', 'MEILLEURE']), // RG-21
      pvMatiereReprise: z.literal('ANNEE_EN_COURS'), // RG-23
      mentionPv: z.string().nullable(),
      droits: z.union([z.literal('IDENTIQUES'), seuilsDroits]), // RG-24
      redoublementsMax: z.number().int().positive().nullable(), // RG-25
    }),
    dettes: z.strictObject({
      autorisees: z.boolean().nullable(), // RG-22 : null = calcul automatique bloqué (Q7, Q17-bis)
      maxUe: z.number().int().positive().nullable(),
      maxCredits: z.number().int().positive().nullable(),
    }),
  })
  .superRefine((j, ctx) => {
    const d = j.droitsUniversitaires;
    if (d.semestre1Min > d.semestre2Min || d.semestre2Min > d.total) {
      ctx.addIssue({ code: 'custom', message: `${ERR}.droitsIncoherents`, path: ['droitsUniversitaires'] });
    }
    const f = j.fraisPreinscription;
    if (f.dontPreinscription + f.dontFraisMedicaux !== f.bordereau) {
      ctx.addIssue({ code: 'custom', message: `${ERR}.bordereauIncoherent`, path: ['fraisPreinscription'] });
    }
  });

export type JeuRegles = z.infer<typeof JeuReglesSchema>;
export type TrancheGrille = z.infer<typeof TrancheGrilleSchema>;
