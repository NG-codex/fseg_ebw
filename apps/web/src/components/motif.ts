/** True if the motif is long enough (same rule as `motifSchema` in @fseg/contrats: at least 10 characters). */
export const isMotifValid = (motif: string) => motif.trim().length >= 10;
