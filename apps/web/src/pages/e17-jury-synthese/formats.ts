/** JJ/MM/AAAA in both languages (house format). */
export const formatDateCourte = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));

/** « 11,88 » in French, « 11.88 » in English. */
export const formatNote = (v: string | null, langue: string) =>
  v === null
    ? ''
    : new Intl.NumberFormat(langue.startsWith('en') ? 'en-GB' : 'fr-FR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(v));
