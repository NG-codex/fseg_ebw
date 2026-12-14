import { Button, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import classes from './Editions.module.css';

/** Header field « Vérifier un document »: the reference printed in the footer of a final document. */
export function ChampVerification({ onVerifier }: { onVerifier: (reference: string) => void }) {
  const { t } = useTranslation();
  const [reference, setReference] = useState('');
  const verifier = () => {
    const r = reference.trim();
    if (r) onVerifier(r);
  };
  return (
    <form
      className={classes.verifier}
      onSubmit={(e) => {
        e.preventDefault();
        verifier();
      }}
    >
      <TextInput
        aria-label={t('e17.verification.champ')}
        placeholder={t('e17.verification.placeholder')}
        leftSection={<Icon name="verified" size={18} />}
        value={reference}
        onChange={(e) => setReference(e.currentTarget.value)}
        w={260}
      />
      <Button type="submit" variant="default" disabled={!reference.trim()}>
        {t('e17.verification.bouton')}
      </Button>
    </form>
  );
}
