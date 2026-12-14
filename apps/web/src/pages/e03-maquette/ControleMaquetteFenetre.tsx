import type { Formation, ValidationMaquette } from '@fseg/contrats';
import { Button, List } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Banner } from '../../components/Banner';
import { FenetreDetail } from '../../components/FenetreDetail';
import { formatNumber } from '../../i18n/formats';
import { nomFormation } from './nomFormation';

type Props = { opened: boolean; onClose: () => void; formation: Formation; controle: ValidationMaquette | undefined };

/**
 * Result of « Validate the maquette » (`md`): conformity, or the credit gaps by UE (RG-05), worded by the server in
 * the user's language; courses without a responsible teacher are reported without blocking (É-19 criterion 7).
 */
export function ControleMaquetteFenetre({ opened, onClose, formation, controle }: Props) {
  const { t } = useTranslation();
  return (
    <FenetreDetail
      opened={opened && !!controle}
      onClose={onClose}
      size="md"
      title={t('e03.controle.titre')}
      actions={<Button onClick={onClose}>{t('commun.actions.fermer')}</Button>}
    >
      {controle?.valide ? (
        <Banner tone="success">{t('e03.controle.conforme', { formation: nomFormation(formation) })}</Banner>
      ) : (
        <>
          <Banner tone="danger" title={t('e03.controle.nonConforme', { count: controle?.ecarts.length ?? 0 })}>
            {t('e03.controle.nonConformeTexte')}
          </Banner>
          <List size="sm" spacing={6}>
            {controle?.ecarts.map((e) => (
              <List.Item key={e.ueId}>{e.message}</List.Item>
            ))}
          </List>
        </>
      )}
      {!!controle?.sansResponsable && (
        <Banner tone="warning">
          {t('e03.maquette.sansResponsable', {
            count: controle.sansResponsable,
            n: formatNumber(controle.sansResponsable),
          })}
        </Banner>
      )}
    </FenetreDetail>
  );
}
