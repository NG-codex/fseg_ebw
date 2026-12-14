import type { DemandeEdition } from '@fseg/contrats';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError, saveFile } from '../../api/client';
import { editionsKeys, tacheEnCours, telechargerEdition, useLancerEdition, useTache } from '../../api/editions';
import { notifySuccess } from '../../components/notifications';
import { imprimerPdf } from './imprimerPdf';

/** What to do with the file once produced: show the first page, print it, or save it (Excel). */
export type Intention = 'apercu' | 'imprimer' | 'enregistrer';
export type Fichier = { blob: Blob; name: string; url: string };

/** File name when the server sends none: « RESULTATS_MATIERE.pdf ». */
const nomFichier = (demande: Pick<DemandeEdition, 'type' | 'format'>) => `${demande.type}.${demande.format}`;

/**
 * Production of an edition (contract § 1, design file § 3.9): `POST /editions` (202 with the task), then
 * `GET /taches/{id}` every 2 seconds while the deferred task runs (progress bar), then `GET /editions/{id}/fichier`.
 * The PDF feeds the preview; printing and the Excel export act on the file as soon as it is there.
 */
export function useProductionEdition(messageFin: string) {
  const client = useQueryClient();
  const lancer = useLancerEdition();
  const [demande, setDemande] = useState<DemandeEdition | null>(null);
  const [intention, setIntention] = useState<Intention>('apercu');
  const [fichier, setFichier] = useState<Fichier | null>(null);
  const [erreurFichier, setErreurFichier] = useState<unknown>(null);
  const creee = lancer.data ?? null;
  const { data: tache } = useTache(creee?.tacheId ?? null);
  const traite = useRef<string | null>(null);
  const monte = useRef(true);
  const derniers = useRef({ intention, messageFin, demande });
  derniers.current = { intention, messageFin, demande };

  useEffect(() => {
    monte.current = true;
    return () => {
      monte.current = false;
    };
  }, []);

  useEffect(() => {
    if (!creee || tache?.etat !== 'TERMINEE' || traite.current === creee.editionId) return;
    traite.current = creee.editionId;
    const { intention: quoi, messageFin: message, demande: d } = derniers.current;
    void client.invalidateQueries({ queryKey: editionsKeys.recentes });
    telechargerEdition(creee.editionId)
      .then(({ blob, name = d ? nomFichier(d) : 'edition.pdf' }) => {
        if (!monte.current) return;
        notifySuccess(message);
        if (quoi === 'enregistrer') {
          saveFile(blob, name);
          return;
        }
        setFichier({ blob, name, url: URL.createObjectURL(blob) });
        if (quoi === 'imprimer') imprimerPdf(blob);
      })
      .catch((e: unknown) => {
        if (monte.current) setErreurFichier(e);
      });
  }, [creee, tache?.etat, client]);

  useEffect(
    () => () => {
      if (fichier) URL.revokeObjectURL(fichier.url);
    },
    [fichier],
  );

  const produire = (nouvelle: DemandeEdition, quoi: Intention) => {
    const memeDocument = demande && JSON.stringify(demande) === JSON.stringify(nouvelle);
    if (quoi === 'imprimer' && fichier && memeDocument) {
      imprimerPdf(fichier.blob);
      return;
    }
    setDemande(nouvelle);
    setIntention(quoi);
    setErreurFichier(null);
    traite.current = null;
    lancer.mutate(nouvelle);
  };

  // A failed task carries its reason in the user's language (`erreur` of the task).
  const echec = tache?.etat === 'ECHEC' ? (tache.erreur ? new ApiError(500, tache.erreur) : true) : null;

  return {
    produire,
    enCours: lancer.isPending || (!!creee && (!tache || tacheEnCours(tache))),
    pourcentage: tache?.pourcentage ?? 0,
    intention,
    fichier,
    echec,
    erreur: lancer.error ?? erreurFichier,
  };
}
