import type { Epreuve } from '@fseg/contrats';
import { NumberInput, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSaisirPresents } from '../../api/evaluations';
import { Banner } from '../../components/Banner';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import classes from './PageEnTetes.module.css';

type Props = { epreuve: Epreuve; opened: boolean; onClose: () => void };

/**
 * Number of students present at the épreuve (RG-56), read on the attendance sheet or the invigilation report, with
 * its optional reference: `PUT /epreuves/{id}/presents` (F-20 E). It is compared with the students allowed to compose
 * and with the copies (RG-58); "Terminer la saisie" requires as many copies as students present.
 */
export function FenetrePresents({ epreuve, opened, onClose }: Props) {
  const { t } = useTranslation();
  const enregistrer = useSaisirPresents(epreuve);
  const initial = { nombre: epreuve.presents?.nombre ?? '', reference: epreuve.presents?.reference ?? '' };
  const [nombre, setNombre] = useState<number | string>(initial.nombre);
  const [reference, setReference] = useState(initial.reference);
  const [tente, setTente] = useState(false);
  const valide = typeof nombre === 'number' && Number.isInteger(nombre) && nombre >= 0;

  return (
    <FenetreFormulaire
      opened={opened}
      onClose={onClose}
      title={t('e10.effectifs.presents.titre', { code: epreuve.codeMatiere })}
      dirty={nombre !== initial.nombre || reference !== initial.reference}
      submitLabel={t('e10.effectifs.presents.enregistrer')}
      submitting={enregistrer.isPending}
      error={enregistrer.error}
      onSubmit={() => {
        setTente(true);
        if (!valide) return;
        enregistrer.mutate(
          { nombre, ...(reference.trim() ? { reference: reference.trim() } : {}) },
          {
            onSuccess: () => {
              notifySuccess(t('e10.effectifs.presents.enregistre'));
              onClose();
            },
          },
        );
      }}
    >
      <p className={classes.aide}>{t('e10.effectifs.presents.texte')}</p>
      {epreuve.enTetesTermines && <Banner tone="warning">{t('e10.effectifs.presents.rouvre')}</Banner>}
      <NumberInput
        label={t('e10.effectifs.presents.nombre')}
        value={nombre}
        onChange={setNombre}
        allowDecimal={false}
        allowNegative={false}
        min={0}
        max={100000}
        hideControls
        withAsterisk
        data-autofocus
        error={tente && !valide ? t('e10.effectifs.presents.erreurNombre') : undefined}
      />
      <TextInput
        label={t('e10.effectifs.presents.reference')}
        value={reference}
        onChange={(e) => setReference(e.currentTarget.value)}
        maxLength={80}
      />
    </FenetreFormulaire>
  );
}
