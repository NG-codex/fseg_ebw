import { ApiError, errorMessage } from '../api/client';
import { Banner } from './Banner';
import { StaleVersionBanner } from './StaleVersionBanner';

/** Server error at the top of a modal (duplicate, state, version conflict); the user's input is kept. */
export function ModalError({ error, onReload }: { error: unknown; onReload?: () => void }) {
  if (!error) return null;
  if (error instanceof ApiError && error.code === 'VERSION_PERIMEE' && onReload)
    return <StaleVersionBanner onReload={onReload} />;
  return <Banner tone="danger">{errorMessage(error)}</Banner>;
}
