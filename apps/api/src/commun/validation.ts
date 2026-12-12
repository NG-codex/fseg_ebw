// Validation des entrées par les schémas Zod partagés avec l'interface (packages/contrats) : une entrée invalide
// donne 400 VALIDATION, avec le premier champ en cause et, pour chaque problème, son champ et son message
// traduit. Les valeurs reçues ne partent que dans les journaux (masquées en production), jamais dans la réponse.
import { type PipeTransform } from '@nestjs/common';
import type { z } from '@fseg/contrats';
import { contexteCourant } from './contexte.js';
import { erreurs } from './erreurs.js';
import { existeCle, traduire } from './i18n.js';

// Message d'un problème Zod : sa clé de catalogue si le schéma en fournit une, sinon le message générique.
function cleDuProbleme(message: string): string {
  return message.startsWith('erreurs.') && existeCle(message) ? message : 'erreurs.api.VALIDATION';
}

export class ValidationZod<S extends z.ZodType> implements PipeTransform<unknown, z.infer<S>> {
  constructor(private readonly schema: S) {}

  transform(valeur: unknown): z.infer<S> {
    const resultat = this.schema.safeParse(valeur, { reportInput: true });
    if (resultat.success) return resultat.data;
    const langue = contexteCourant()?.langue ?? 'FR';
    // Un problème « custom » peut porter des paramètres du message (ex. code et total des pourcentages, RG-02).
    const parametres = (i: (typeof resultat.error.issues)[number]) =>
      (i as { params?: Record<string, unknown> }).params ?? {};
    const problemes = resultat.error.issues.map((i) => ({
      champ: i.path.join('.'),
      message: traduire(cleDuProbleme(i.message), langue, parametres(i)),
    }));
    const premier = resultat.error.issues[0];
    throw erreurs.validation({
      champ: problemes[0]?.champ || undefined,
      cle: cleDuProbleme(premier?.message ?? ''),
      params: { ...(premier ? parametres(premier) : {}), problemes },
      // La valeur reçue est rangée sous le nom de son champ, pour que le masquage des journaux s'applique
      // (un mot de passe invalide n'apparaît jamais, une note seulement hors production).
      details: resultat.error.issues.map((i) => ({
        champ: i.path.join('.'),
        regle: i.code,
        recu: { [String(i.path.at(-1) ?? 'valeur')]: (i as { input?: unknown }).input },
      })),
    });
  }
}

// Raccourci : @Body(corps(MonSchema)).
export const corps = <S extends z.ZodType>(schema: S) => new ValidationZod(schema);
