/** Calendar of the academic year drawn by FilAnnee (É-01, É-02). */

/** First day of each month of the year, from the month of the start date to the month of the end date. */
export function moisDeLAnnee(debut: Date, fin: Date): Date[] {
  const mois: Date[] = [];
  for (
    let d = new Date(debut.getFullYear(), debut.getMonth(), 1);
    d <= fin;
    d = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  )
    mois.push(d);
  return mois;
}

/** Position of a day on the thread, between 0 and 1: its month, then its day within the month. */
export function positionDuJour(mois: Date[], jour: Date): number | null {
  const rang = mois.findIndex((m) => m.getFullYear() === jour.getFullYear() && m.getMonth() === jour.getMonth());
  if (rang < 0) return null;
  const jours = new Date(jour.getFullYear(), jour.getMonth() + 1, 0).getDate();
  return (rang + (jour.getDate() - 1) / jours) / mois.length;
}

const JOUR = 86_400_000;

/** Week of the academic year (1 = the week of its start date), or null outside the year. */
export function semaineDeLAnnee(dateDebut: string, dateFin: string, jour: Date): number | null {
  const debut = new Date(dateDebut).getTime();
  const fin = new Date(dateFin).getTime();
  const t = jour.getTime();
  if (Number.isNaN(debut) || Number.isNaN(fin) || t < debut || t > fin + JOUR) return null;
  return Math.floor((t - debut) / (7 * JOUR)) + 1;
}
