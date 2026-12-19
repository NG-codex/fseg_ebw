import { useTranslation } from 'react-i18next';
import { ApiError, errorMessage } from '../api/client';
import { Banner } from './Banner';
import { ErreurAcces } from './ErreurAcces';
import { presentationErreur } from './presentationErreur';
import { ReferenceErreur } from './ReferenceErreur';
import { StaleVersionBanner } from './StaleVersionBanner';

/** Errors whose message asks to reload the data before trying again (version conflict, stale reference). */
const CODES_A_RECHARGER = new Set(['VERSION_PERIMEE', 'CONFLIT', 'REFERENCE_INVALIDE']);

type Props = {
  error: unknown;
  /** Reloads the data: "Reload" button for a version conflict (rule 7) or a stale reference. */
  onReload?: () => void;
  /** The message is already under the field it names (`useErreurChamp`): the banner only asks to correct it. */
  champRattache?: boolean;
};

/**
 * Server error at the top of a modal (duplicate, state, version conflict); the user's input is kept. The server
 * message (already translated) is always shown, with what helps around it: "Reload" for a conflict, the access
 * box for a refusal, the reference to give for a technical error.
 */
export function ModalError({ error, onReload, champRattache = false }: Props) {
  const { t } = useTranslation();
  if (!error) return null;
  const p = presentationErreur(error);
  if (p.categorie === 'autorisation') return <ErreurAcces error={error} compact />;
  if (error instanceof ApiError && CODES_A_RECHARGER.has(error.code) && onReload)
    return <StaleVersionBanner onReload={onReload} message={errorMessage(error)} />;
  if (champRattache) return <Banner tone="danger">{t('commun.etatErreur.champSignale')}</Banner>;
  return (
    <Banner tone="danger">
      <div>{errorMessage(error)}</div>
      {p.reference && (
        <div>
          <ReferenceErreur reference={p.reference} />
        </div>
      )}
    </Banner>
  );
}
