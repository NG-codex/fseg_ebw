import type { CopieDetaillee, Epreuve, EtudiantSansEnTete } from '@fseg/contrats';
import { Select, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MatriculeIntrouvable, useRattacherCopie } from '../../api/evaluations';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { isMotifValid } from '../../components/motif';
import { notifySuccess } from '../../components/notifications';
import { nomComplet } from './libelles';

/** Choice "another student": the matricule is typed, as before the candidates were served. */
const AUTRE = 'autre';

type Props = {
  epreuve: Epreuve;
  /** Year of the session: a typed matricule is looked up among the students of the semester. */
  anneeId: string | undefined;
  copie: CopieDetaillee | null;
  /** Expected students without a header (RG-58); undefined: not loaded, or not readable by this account. */
  candidats: EtudiantSansEnTete[] | undefined;
  /** One copy and one candidate left: the server proposes that student, preselected and to be confirmed. */
  proposition: boolean;
  onClose: () => void;
};

/**
 * Links a header with an unknown matricule to the right student, with a motif (criterion 7, F-20 V). The student is
 * chosen among the expected students without a header: the only one left is proposed (RG-58); with several, the
 * examinations officer decides. Another student is still reachable by typing the matricule.
 */
export function FenetreRattachement({ epreuve, anneeId, copie, candidats, proposition, onClose }: Props) {
  const { t } = useTranslation();
  const rattacher = useRattacherCopie(epreuve, anneeId);
  const [choix, setChoix] = useState<string | null>(null);
  const [matricule, setMatricule] = useState('');
  const [motif, setMotif] = useState('');
  const [tente, setTente] = useState(false);
  const fermer = () => {
    setChoix(null);
    setMatricule('');
    setMotif('');
    setTente(false);
    rattacher.reset();
    onClose();
  };
  const liste = candidats ?? [];
  const propose = proposition && liste.length === 1 ? liste[0]!.inscriptionId : null;
  // The proposed student stays selected until another choice is made.
  const selection = choix ?? propose;
  const parMatricule = liste.length === 0 || selection === AUTRE;
  const valide = (parMatricule ? matricule.trim() !== '' : selection !== null) && isMotifValid(motif);
  const introuvable = parMatricule && rattacher.error instanceof MatriculeIntrouvable;
  const libelle = (e: EtudiantSansEnTete) =>
    [nomComplet(e), e.matricule, e.formation, ...(e.autorise ? [] : [t('e10.saisie.nonAutorise')])].join(' · ');

  return (
    <FenetreFormulaire
      opened={copie !== null}
      onClose={fermer}
      title={t('e10.rattachement.titre', { numero: copie?.numeroAnonymat ?? '' })}
      dirty={choix !== null || matricule !== '' || motif !== ''}
      submitLabel={t('e10.rattachement.enregistrer')}
      submitting={rattacher.isPending}
      error={introuvable ? null : rattacher.error}
      onSubmit={() => {
        setTente(true);
        if (!copie || !valide) return;
        rattacher.mutate(
          parMatricule
            ? { copie, matricule: matricule.trim().toUpperCase(), motif: motif.trim() }
            : { copie, inscriptionId: selection ?? undefined, motif: motif.trim() },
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
      {liste.length > 0 && (
        <Select
          label={t('e10.rattachement.etudiant')}
          description={
            propose ? t('e10.rattachement.propose') : t('e10.rattachement.aChoisir', { count: liste.length })
          }
          data={[
            ...liste.map((e) => ({ value: e.inscriptionId, label: libelle(e) })),
            { value: AUTRE, label: t('e10.rattachement.autre') },
          ]}
          value={selection}
          onChange={setChoix}
          allowDeselect={false}
          searchable
          withAsterisk
          {...(propose ? {} : { 'data-autofocus': true })}
          error={tente && selection === null ? t('erreurs.champ.obligatoire') : undefined}
        />
      )}
      {parMatricule && (
        <TextInput
          label={t('e10.rattachement.matricule')}
          description={t('e10.rattachement.matriculeAide')}
          value={matricule}
          onChange={(e) => setMatricule(e.currentTarget.value)}
          withAsterisk
          {...(liste.length === 0 ? { 'data-autofocus': true } : {})}
          error={
            tente && matricule.trim() === ''
              ? t('erreurs.champ.obligatoire')
              : introuvable
                ? t('e10.rattachement.introuvable', { matricule: matricule.trim().toUpperCase() })
                : undefined
          }
        />
      )}
      <ChampMotif
        value={motif}
        onChange={(e) => setMotif(e.currentTarget.value)}
        {...(propose ? { 'data-autofocus': true } : {})}
        error={tente && !isMotifValid(motif) ? t('erreurs.champ.motifCourt') : undefined}
      />
    </FenetreFormulaire>
  );
}
