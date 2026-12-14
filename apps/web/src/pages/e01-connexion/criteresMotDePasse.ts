/** Rules of a new password shown as a checklist (mockup V02); the schema of @fseg/contrats remains the reference. */
export type CritereMotDePasse = 'longueur' | 'lettre' | 'chiffre' | 'identiques';

export function criteresMotDePasse(nouveau: string, confirmation: string): Record<CritereMotDePasse, boolean> {
  return {
    longueur: nouveau.length >= 10,
    lettre: /[A-Za-zÀ-ÿ]/.test(nouveau),
    chiffre: /\d/.test(nouveau),
    identiques: nouveau.length > 0 && nouveau === confirmation,
  };
}
