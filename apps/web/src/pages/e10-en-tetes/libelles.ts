/** "NGONO Marie": names then first names, as on the copy header. */
export function nomComplet(etudiant: { noms: string | null; prenoms: string | null }) {
  return [etudiant.noms, etudiant.prenoms].filter(Boolean).join(' ');
}
