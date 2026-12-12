/**
 * Screen preview, for development only (`pnpm --filter @fseg/web dev:apercu`, Vite mode "apercu"): no request
 * leaves the browser and no data is shown, every screen appears empty with all its actions. The production build
 * (mode "production") drops this code: the server stays the only authority on access (invariant 4).
 */
export const APERCU = import.meta.env.MODE === 'apercu';

/** `enabled` flag of a query: never in preview mode (no request, empty screen). */
export const actif = (condition = true) => !APERCU && condition;
