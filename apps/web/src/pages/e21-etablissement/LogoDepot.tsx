import { Button, FileButton, Group } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/client';
import { logoUrl, useDeposerLogo } from '../../api/etablissement';
import { Icon } from '../../components/Icon';
import classes from './Etablissement.module.css';

type Props = {
  libelle: string;
  valeur: string | null;
  onChange: (reference: string | null) => void;
  facultatif?: boolean;
  lectureSeule: boolean;
};

/**
 * Logo of the header (V04): preview and deposit; format, size and dimensions (PNG or JPG, 2 MB, 300 × 300 px,
 * criterion 3) are checked by the server on the content of the file, whose message is shown.
 */
export function LogoDepot({ libelle, valeur, onChange, facultatif, lectureSeule }: Props) {
  const { t } = useTranslation();
  const deposer = useDeposerLogo();
  const [erreur, setErreur] = useState<string | null>(null);
  const url = logoUrl(valeur);

  const choisir = (fichier: File | null) => {
    if (!fichier) return;
    setErreur(null);
    deposer.mutate(fichier, {
      onSuccess: (r) => onChange(r.fichier),
      onError: (e) => setErreur(errorMessage(e)),
    });
  };

  return (
    <div className={classes.logo}>
      <div className={classes.logoApercu}>
        {url ? <img src={url} alt={libelle} /> : <Icon name="image" size={28} color="var(--fseg-ink-secondary)" />}
      </div>
      <div className={classes.logoTexte}>
        <span className={classes.logoLibelle}>{libelle}</span>
        <span className={classes.aide}>{t('e21.logo.regles')}</span>
        {erreur && (
          <span role="alert" className={classes.erreur}>
            {erreur}
          </span>
        )}
      </div>
      {!lectureSeule && (
        <Group gap="xs" wrap="nowrap">
          <FileButton onChange={choisir} accept="image/png,image/jpeg">
            {(props) => (
              <Button
                size="xs"
                variant="default"
                loading={deposer.isPending}
                leftSection={<Icon name="upload" size={16} />}
                {...props}
              >
                {valeur ? t('e21.logo.remplacer') : t('e21.logo.deposer')}
              </Button>
            )}
          </FileButton>
          {facultatif && valeur && (
            <Button size="xs" variant="subtle" color="brick" onClick={() => onChange(null)}>
              {t('e21.logo.retirer')}
            </Button>
          )}
        </Group>
      )}
    </div>
  );
}
