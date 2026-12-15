type Props = {
  noms: string;
  prenoms: string;
  /** "ATANGANA M.": first names cut to their initial (narrow columns). */
  abrege?: boolean;
};

/** Name of a student in a list (v3): surnames in bold, first names in regular weight. Data, never translated. */
export function NomEtudiant({ noms, prenoms, abrege = false }: Props) {
  const premier = prenoms.trim();
  const suite = abrege && premier ? `${premier.charAt(0)}.` : premier;
  return (
    <span>
      <strong>{noms}</strong>
      {suite && ` ${suite}`}
    </span>
  );
}
