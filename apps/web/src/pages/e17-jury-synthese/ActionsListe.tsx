import type { ListeJuryVue } from '@fseg/contrats';
import { Button, FileButton, Group } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { saveFile } from '../../api/client';
import {
  telechargerListeSignee,
  useActualiserListeJury,
  useDeposerListeSignee,
  useValiderListeJury,
} from '../../api/jurys';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { notifyError, notifySuccess } from '../../components/notifications';
import { useDroits } from '../../droits/useDroits';
import { useProductionEdition } from '../e17-editions/useProductionEdition';

/**
 * Actions on one list of the board: preview, board document (PDF for signature, Excel), refresh of a draft, upload
 * of the signed PDF (which freezes the list), validation of a corrective list by the head of faculty (F-43 V), and
 * download of the signed copy.
 */
export function ActionsListe({ liste, onApercu }: { liste: ListeJuryVue; onApercu: () => void }) {
  const { t, i18n } = useTranslation();
  const { can } = useDroits();
  const production = useProductionEdition(t('jurys.notifications.pdf'));
  const actualiser = useActualiserListeJury();
  const deposer = useDeposerListeSignee();
  const valider = useValiderListeJury();
  const [confirmer, setConfirmer] = useState(false);
  // Signed PDF chosen, waiting for the confirmation that freezes the list (test report 8.2-a).
  const [fichier, setFichier] = useState<File | null>(null);
  const resetFichier = useRef<() => void>(null);
  const fermerDepot = () => {
    setFichier(null);
    deposer.reset();
    resetFichier.current?.();
  };
  const brouillon = liste.statut === 'BROUILLON';
  const editer = can('F-43', 'E');

  useEffect(() => {
    if (production.erreur) notifyError(production.erreur);
  }, [production.erreur]);

  const document = (format: 'pdf' | 'xlsx') =>
    production.produire(
      {
        type: 'LISTE_JURY',
        parametres: { liste: liste.id },
        format,
        langue: i18n.language.startsWith('en') ? 'en' : 'fr',
        definitive: false,
      },
      'enregistrer',
    );

  return (
    <Group gap={4} wrap="nowrap">
      <Button size="compact-sm" variant="subtle" onClick={onApercu}>
        {t('jurys.actions.apercu')}
      </Button>
      {editer && (
        <>
          <Button size="compact-sm" variant="default" loading={production.enCours} onClick={() => document('pdf')}>
            {t('jurys.actions.pdf')}
          </Button>
          <Button size="compact-sm" variant="default" loading={production.enCours} onClick={() => document('xlsx')}>
            {t('jurys.actions.excel')}
          </Button>
        </>
      )}
      {editer && brouillon && (
        <Button
          size="compact-sm"
          variant="subtle"
          loading={actualiser.isPending}
          onClick={() =>
            actualiser.mutate(liste.id, {
              onSuccess: () => notifySuccess(t('jurys.notifications.actualisee')),
              onError: notifyError,
            })
          }
        >
          {t('jurys.actions.actualiser')}
        </Button>
      )}
      {can('F-43', 'V') && liste.aValider && brouillon && (
        <Button size="compact-sm" onClick={() => setConfirmer(true)}>
          {t('jurys.actions.valider')}
        </Button>
      )}
      {editer && brouillon && !liste.aValider && (
        <FileButton accept="application/pdf" resetRef={resetFichier} onChange={setFichier}>
          {(props) => (
            <Button {...props} size="compact-sm" loading={deposer.isPending}>
              {t('jurys.actions.deposer')}
            </Button>
          )}
        </FileButton>
      )}
      {liste.statut === 'SIGNEE' && (
        <Button
          size="compact-sm"
          variant="subtle"
          onClick={() =>
            void telechargerListeSignee(liste.id)
              .then(({ blob, name }) => saveFile(blob, name ?? `liste-jury-${liste.numero}.pdf`))
              .catch(notifyError)
          }
        >
          {t('jurys.actions.signe')}
        </Button>
      )}
      <ConfirmationSensible
        opened={fichier !== null}
        onClose={fermerDepot}
        title={t('jurys.depot.titre', { numero: liste.numero })}
        consequences={t('jurys.depot.consequences', { fichier: fichier?.name ?? '' })}
        confirmLabel={t('jurys.actions.deposer')}
        requireAcknowledgement
        submitting={deposer.isPending}
        // A refused file is said in the window, not in a notification that would stay after a later success (8.2-b).
        error={deposer.error}
        onConfirm={() => {
          if (!fichier) return;
          deposer
            .mutateAsync({ id: liste.id, fichier })
            .then(() => {
              fermerDepot();
              notifySuccess(t('jurys.notifications.signee'));
            })
            .catch(() => undefined);
        }}
      />
      <ConfirmationSensible
        opened={confirmer}
        onClose={() => setConfirmer(false)}
        title={t('jurys.validation.titre')}
        consequences={t('jurys.validation.consequences')}
        confirmLabel={t('jurys.actions.valider')}
        requireMotif
        submitting={valider.isPending}
        error={valider.error}
        onConfirm={(motif) =>
          valider.mutate(
            { id: liste.id, motif },
            {
              onSuccess: () => {
                setConfirmer(false);
                notifySuccess(t('jurys.notifications.validee'));
              },
            },
          )
        }
      />
    </Group>
  );
}
