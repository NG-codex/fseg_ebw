import type { CopieDetaillee, Epreuve } from '@fseg/contrats';
import { TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MatriculeIntrouvable, useRattacherCopie } from '../../api/evaluations';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { isMotifValid } from '../../components/motif';
import { notifySuccess } from '../../components/notifications';

type Props = {
  epreuve: Epreuve;
  /** Year of the session: the student is looked up among the students of the semester. */
  anneeId: string | undefined;
  copie: CopieDetaillee | null;
  onClose: () => void;
};

/** Links a header with an unknown matricule to the right student, with a motif (criterion 7, F-20 V). */
export function FenetreRattachement({ epreuve, anneeId, copie, onClose }: Props) {
  const { t } = useTranslation();
  const rattacher = useRattacherCopie(epreuve, anneeId);
  const [matricule, setMatricule] = useState('');
  const [motif, setMotif] = useState('');
  const [tente, setTente] = useState(false);
  const fermer = () => {
    setMatricule('');
    setMotif('');
    setTente(false);
    rattacher.reset();
    onClose();
  };
  const valide = matricule.trim() !== '' && isMotifValid(motif);
  const introuvable = rattacher.error instanceof MatriculeIntrouvable;
  return (
    <FenetreFormulaire
      opened={copie !== null}
      onClose={fermer}
      title={t('e10.rattachement.titre', { numero: copie?.numeroAnonymat ?? '' })}
      dirty={matricule !== '' || motif !== ''}
      submitLabel={t('e10.rattachement.enregistrer')}
      submitting={rattacher.isPending}
      error={introuvable ? null : rattacher.error}
      onSubmit={() => {
        setTente(true);
        if (!copie || !valide) return;
        rattacher.mutate(
          { copie, matricule: matricule.trim().toUpperCase(), motif: motif.trim() },
          {
            onSuccess: () => {
              notifySuccess(t('e10.rattachement.fait', { numero: copie.numeroAnonymat }));
              fermer();
            },
          },
        );
      }}
    >
      <p>{t('e10.rattachement.texte', { matricule: copie?.matriculeSaisi ?? '' })}</p>
      <TextInput
        label={t('e10.rattachement.matricule')}
        value={matricule}
        onChange={(e) => setMatricule(e.currentTarget.value)}
        withAsterisk
        data-autofocus
        error={
          tente && matricule.trim() === ''
            ? t('erreurs.champ.obligatoire')
            : introuvable
              ? t('e10.rattachement.introuvable', { matricule: matricule.trim().toUpperCase() })
              : undefined
        }
      />
      <ChampMotif
        value={motif}
        onChange={(e) => setMotif(e.currentTarget.value)}
        error={tente && !isMotifValid(motif) ? t('erreurs.champ.motifCourt') : undefined}
      />
    </FenetreFormulaire>
  );
}
