import { Button } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useEtudiant, useValiderSecours } from '../../api/etudiants';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { ModalFrame } from '../../components/ModalFrame';
import { notifySuccess } from '../../components/notifications';
import { useDroits } from '../../droits/useDroits';
import classes from './e06.module.css';
import { EnteteFiche } from './EnteteFiche';
import { inscriptionCourante, secoursAConfirmer, secoursValideEnAttente } from './libelles';
import { OngletAutorisations } from './OngletAutorisations';
import { OngletCoordonnees } from './OngletCoordonnees';
import { OngletDocuments } from './OngletDocuments';
import { OngletHistorique } from './OngletHistorique';
import { OngletIdentite } from './OngletIdentite';
import { OngletInscriptions } from './OngletInscriptions';
import { OngletMoratoires } from './OngletMoratoires';
import { OngletPaiements } from './OngletPaiements';
import { OngletParcours } from './OngletParcours';
import { OngletRequetes } from './OngletRequetes';
import { OngletResultats } from './OngletResultats';

/** Position of the student in the list of the screen that opened the record, for « Previous » and « Next ». */
export type NavigationFiche = { position: number; total: number; precedent?: () => void; suivant?: () => void };

type Props = {
  id: string | null | undefined;
  onClose: () => void;
  anneeLibelle?: string;
  navigation?: NavigationFiche;
};

type Onglet = { cle: string; visible: boolean; contenu: () => ReactNode };

/**
 * Student record (V17) in a large window (80 % of the screen, DA-55, replaces the side panel of DA-53): header,
 * tabs on top kept in the address (`onglet=`), « Previous » and « Next » through the list of the screen that opened
 * it. Each tab appears with its right: payments and authorisations with F-14 (sent by the server), results with
 * F-60, moratoria with F-61, requests with F-39, documents with F-42. Editing the contact details still opens a
 * centred modal.
 */
export function FenetreFicheEtudiant({ id, onClose, anneeLibelle, navigation }: Props) {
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
        {
          cle: 'resultats',
          visible: etudiant.resultats !== null,
          contenu: () => <OngletResultats etudiantId={etudiant.id} />,
        },
        {
          cle: 'parcours',
          visible: can('F-60'),
          contenu: () => <OngletParcours etudiantId={etudiant.id} inscriptions={etudiant.inscriptions} />,
        },
        { cle: 'moratoires', visible: can('F-61'), contenu: () => <OngletMoratoires etudiantId={etudiant.id} /> },
        { cle: 'requetes', visible: can('F-39'), contenu: () => <OngletRequetes etudiantId={etudiant.id} /> },
        { cle: 'historique', visible: true, contenu: () => <OngletHistorique etudiant={etudiant} /> },
        { cle: 'documents', visible: can('F-42'), contenu: () => <OngletDocuments etudiantId={etudiant.id} /> },
        {
          cle: 'autorisations',
          visible: etudiant.autorisation !== null,
          contenu: () => <OngletAutorisations etudiant={etudiant} />,
        },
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

  const pied = (
    <>
      {navigation && navigation.total > 1 && (
        <div className={classes.navigation}>
          <Button
            variant="default"
            leftSection={<Icon name="chevron_left" size={18} />}
            disabled={!navigation.precedent}
            onClick={navigation.precedent}
          >
            {t('commun.actions.precedent')}
          </Button>
          <span>{t('e06.fiche.position', { n: navigation.position, total: navigation.total })}</span>
          <Button
            variant="default"
            rightSection={<Icon name="chevron_right" size={18} />}
            disabled={!navigation.suivant}
            onClick={navigation.suivant}
          >
            {t('commun.actions.suivant')}
          </Button>
        </div>
      )}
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
  );

  return (
    <ModalFrame opened={!!id} onClose={onClose} title={t('e06.fiche.titre')} size="xl" footer={pied}>
      <ModalError error={error ?? validation.error} />
      {isLoading && <Loading />}
      {etudiant && (
        <div className={classes.fiche}>
          {secoursValideEnAttente(etudiant) ? (
            <Banner tone="info">{t('e06.secours.bandeauValide')}</Banner>
          ) : (
            secoursAConfirmer(etudiant) && <Banner tone="warning">{t('e06.secours.bandeau')}</Banner>
          )}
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
    </ModalFrame>
  );
}
