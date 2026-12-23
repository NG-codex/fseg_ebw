import type { ManquePv } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { type ApiError, errorMessage } from '../../api/client';
import { Banner } from '../../components/Banner';

type Props = { error: ApiError; manques: ManquePv[] };

/**
 * Refused PV (É-17): the server message, then one line per missing item — matière and reason (marks not all
 * entered, anonymity not lifted, results not calculated, tutorial marks not validated…).
 */
export function ManquesPv({ error, manques }: Props) {
  const { t } = useTranslation();
  return (
    <Banner tone="danger" title={t('e17.pvIncomplet.titre')}>
      <div>{errorMessage(error)}</div>
      <ul>
        {manques.map((m, i) => (
          <li key={`${m.code ?? ''}-${m.motif}-${i}`}>
            {m.code
              ? t('e17.pvIncomplet.ligne', {
                  matiere: `${m.code} – ${m.intitule ?? ''}`,
                  motif: t(`e17.pvIncomplet.motifs.${m.motif}`, { count: m.n ?? 0 }),
                })
              : t(`e17.pvIncomplet.motifs.${m.motif}`, { count: m.n ?? 0 })}
          </li>
        ))}
      </ul>
    </Banner>
  );
}
