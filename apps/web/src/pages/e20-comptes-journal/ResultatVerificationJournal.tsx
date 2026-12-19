import { useTranslation } from 'react-i18next';
import type { ResultatVerification } from '../../api/audit';
import { Banner } from '../../components/Banner';
import { ModalError } from '../../components/ModalError';
import { formatNumber } from '../../i18n/formats';
import { refusPerimetre } from './refusPerimetre';

/** Result of the check: intact journal, or the first line changed outside the application. */
export function ResultatVerificationJournal({
  resultat,
  error,
}: {
  resultat: ResultatVerification | undefined;
  error: unknown;
}) {
  const { t } = useTranslation();
  if (refusPerimetre(error))
    return (
      <Banner tone="warning" icon="lock" title={t('e20.journal.verification.perimetreTitre')}>
        {t('e20.journal.verification.perimetre')}
      </Banner>
    );
  if (error) return <ModalError error={error} />;
  if (!resultat) return null;
  const lignes = formatNumber(resultat.lignesVerifiees);
  return resultat.valide || !resultat.rupture ? (
    <Banner tone="success" icon="verified_user" title={t('e20.journal.verification.valideTitre')}>
      {t('e20.journal.verification.valide', { lignes })}
    </Banner>
  ) : (
    <Banner tone="danger" icon="gpp_bad" title={t('e20.journal.verification.ruptureTitre')}>
      {t(`e20.journal.verification.rupture.${resultat.rupture.raison}`, { ligne: resultat.rupture.id, lignes })}
    </Banner>
  );
}
