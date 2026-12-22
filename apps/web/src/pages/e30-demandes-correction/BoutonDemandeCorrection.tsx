import { Button, type ButtonProps } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { FenetreDemandeCorrection, type ContexteDemande } from './FenetreDemandeCorrection';

type Props = Omit<ButtonProps, 'children' | 'onClick'> & { contextes: ContexteDemande[] };

/**
 * "Request a correction" button of the entry and settings screens (É-09, É-10, É-11, É-12, É-03, É-21): shown by
 * the screen when a direct correction is no longer possible; opens the request form on the given objects.
 */
export function BoutonDemandeCorrection({ contextes, ...props }: Props) {
  const { t } = useTranslation();
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Button
        variant="default"
        leftSection={<Icon name="rate_review" size={18} />}
        {...props}
        onClick={() => setOuverte(true)}
      >
        {t('demandesCorrection.actions.deposer')}
      </Button>
      {ouverte && <FenetreDemandeCorrection opened onClose={() => setOuverte(false)} contextes={contextes} />}
    </>
  );
}
