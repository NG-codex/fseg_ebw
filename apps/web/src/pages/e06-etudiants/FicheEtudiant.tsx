import { Button } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useEtudiant, useValiderSecours } from '../../api/etudiants';
import { Banner } from '../../components/Banner';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { notifySuccess } from '../../components/notifications';
import { useDroits } from '../../droits/useDroits';
import classes from './e06.module.css';
import { EnteteFiche } from './EnteteFiche';
import { inscriptionCourante, secoursAConfirmer } from './libelles';
import { OngletCoordonnees } from './OngletCoordonnees';
import { OngletHistorique } from './OngletHistorique';
import { OngletIdentite } from './OngletIdentite';
import { OngletInscriptions } from './OngletInscriptions';
import { OngletPaiements } from './OngletPaiements';
import { OngletParcours } from './OngletParcours';
import { OngletResultats } from './OngletResultats';

type Props = { id: string | null | undefined; onClose: () => void; anneeLibelle: string | undefined };

type Onglet = { cle: string; visible: boolean; contenu: () => ReactNode };

/**
 * Student record (V17), full-screen modal over the list (rule 9): header, tabs kept in the address
 * (`onglet=`). Payments and results appear when the server sends them (F-14, F-60), the study record with F-60.
 */
export function FicheEtudiant({ id, onClose, anneeLibelle }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const [params, setParams] = useSearchParams();
  const { data: etudiant, isLoading, error, refetch } = useEtudiant(id ?? undefined);
  const validation = useValiderSecours(id ?? '');

  const onglets: Onglet[] = etudiant
    ? [
        { cle: 'identite', visible: true, contenu: () => <OngletIdentite etudiant={etudiant} /> },
        {
          cle: 'coordonnees',
          visible: true,
          contenu: () => <OngletCoordonnees etudiant={etudiant} onReload={() => void refetch()} />,
        },
        { cle: 'inscriptions', visible: true, contenu: () => <OngletInscriptions etudiant={etudiant} /> },
        {
          cle: 'paiements',
          visible: etudiant.paiements !== null,
          contenu: () => <OngletPaiements etudiant={etudiant} />,
        },
        { cle: 'parcours', visible: can('F-60'), contenu: () => <OngletParcours etudiantId={etudiant.id} /> },
        { cle: 'resultats', visible: etudiant.resultats !== null, contenu: () => <OngletResultats /> },
        { cle: 'historique', visible: true, contenu: () => <OngletHistorique etudiant={etudiant} /> },
      ].filter((o) => o.visible)
    : [];
  const demande = params.get('onglet');
  const actif = onglets.find((o) => o.cle === demande) ?? onglets[0];
  const choisir = (cle: string) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.set('onglet', cle);
        return next;
      },
      { replace: true },
    );
  const aValider = !!etudiant?.secours && !etudiant.secours.valideLe && can('F-08bis', 'V');

  return (
    <FenetreDetail
      opened={!!id}
      onClose={onClose}
      title={t('e06.fiche.titre')}
      size="full"
      error={error}
      actions={
        <>
          {aValider && (
            <Button
              color="forest"
              leftSection={<Icon name="verified" size={18} />}
              loading={validation.isPending}
              onClick={() =>
                validation.mutate(
                  { version: etudiant.version },
                  { onSuccess: () => notifySuccess(t('e06.secours.valide')) },
                )
              }
            >
              {t('e06.secours.valider')}
            </Button>
          )}
          <Button variant="default" onClick={onClose}>
            {t('commun.actions.fermer')}
          </Button>
        </>
      }
    >
      <ModalError error={validation.error} />
      {isLoading && <Loading />}
      {etudiant && (
        <div className={classes.fiche}>
          {secoursAConfirmer(etudiant) && <Banner tone="warning">{t('e06.secours.bandeau')}</Banner>}
          <EnteteFiche etudiant={etudiant} inscription={inscriptionCourante(etudiant.inscriptions, anneeLibelle)} />
          <div className={classes.onglets}>
            <div className={classes.ongletsListe} role="tablist" aria-label={t('e06.fiche.onglets')}>
              {onglets.map((o) => (
                <button
                  key={o.cle}
                  type="button"
                  role="tab"
                  id={`e06-onglet-${o.cle}`}
                  aria-selected={o === actif}
                  aria-controls="e06-panneau"
                  className={`${classes.onglet} ${o === actif ? classes.ongletActif : ''}`}
                  onClick={() => choisir(o.cle)}
                >
                  {t(`e06.onglets.${o.cle}`)}
                </button>
              ))}
            </div>
            <div role="tabpanel" id="e06-panneau" aria-labelledby={actif ? `e06-onglet-${actif.cle}` : undefined}>
              {actif?.contenu()}
            </div>
          </div>
        </div>
      )}
    </FenetreDetail>
  );
}
