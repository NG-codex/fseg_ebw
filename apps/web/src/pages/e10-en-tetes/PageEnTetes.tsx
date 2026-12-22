import type { CopieDetaillee } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/client';
import { estDetaillee, useCopies, useTerminerEnTetes } from '../../api/evaluations';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifyError, notifySuccess } from '../../components/notifications';
import { SelecteurContexte } from '../../components/SelecteurContexte';
import { useUrlModal } from '../../components/useUrlModal';
import { useDroits } from '../../droits/useDroits';
import { formatDate } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { anomaliesEpreuve } from './controlesEnTete';
import { BoutonDemandeCorrection } from '../e30-demandes-correction/BoutonDemandeCorrection';
import { AssociationsEnTetes } from './AssociationsEnTetes';
import { BandeauEpreuve } from './BandeauEpreuve';
import { CartePresents } from './CartePresents';
import { DerniersEnTetes } from './DerniersEnTetes';
import { FenetreAnomalies } from './FenetreAnomalies';
import { FenetrePlage } from './FenetrePlage';
import { FenetreRattachement } from './FenetreRattachement';
import { ListeControle } from './ListeControle';
import classes from './PageEnTetes.module.css';
import { PanneauAnomalies } from './PanneauAnomalies';
import { blocagePresents, presentsEpreuve } from './presents';
import { PucePresents } from './PucePresents';
import { RetourEnTete } from './RetourEnTete';
import { SaisieEnTete } from './SaisieEnTete';
import { ETATS_PERMIS, etatPermis, useEpreuveCourante } from './useEpreuveCourante';
import { useSaisieEnTete } from './useSaisieEnTete';

const LISTES_ANOMALIE = ['sansAutorisation', 'nonRattaches'] as const;

/**
 * É-10 — Copy headers (mockup V28): the operator types, for each detached header, the anonymity number and the
 * matricule, compares the name shown with the handwritten one, and moves on. F-20 (entry E, control V), F-22
 * (confidential list), F-25 E (associations checked). The cumulative number ↔ student list is served to the control
 * right only (invariant 3), and only on demand: the server journals each consultation of the correspondence and then
 * keeps its reader away from the marks of the épreuve (RG-39, separation).
 */
export function PageEnTetes() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const courante = useEpreuveCourante();
  const { epreuve, session } = courante;
  const controle = can('F-20', 'V');
  const peutSaisir = can('F-20', 'E');
  const anomalie = useUrlModal('anomalies');
  const typeAnomalie = LISTES_ANOMALIE.find((x) => x === anomalie.value && controle) ?? null;
  // Correspondence (control right): loaded when asked for, or when an anomaly list is opened.
  const [correspondance, setCorrespondance] = useState(false);
  const copiesQuery = useCopies(epreuve?.id, controle ? correspondance || typeAnomalie !== null : peutSaisir);
  const servies = copiesQuery.data;
  const detaillees = useMemo(() => (servies ?? []).filter((c): c is CopieDetaillee => estDetaillee(c)), [servies]);
  const numerosPris = useMemo(
    () => (servies ?? []).filter((c) => !estDetaillee(c) || !c.annulee).map((c) => c.numeroAnonymat),
    [servies],
  );
  const saisie = useSaisieEnTete(epreuve, numerosPris);
  const terminer = useTerminerEnTetes(epreuve);
  const confirmationTerminer = useUrlModal('terminer');
  const plage = useUrlModal('plage');
  const [rattachement, setRattachement] = useState<CopieDetaillee | null>(null);

  const raison = !epreuve
    ? null
    : epreuve.controlee || epreuve.anonymatLeve || !etatPermis(session?.etat, ETATS_PERMIS.enTetes)
      ? t('e10.raisons.etat')
      : null;
  // RG-56: the gap between present students and copies blocks the end of the entry (no motif: correct it).
  const blocage = epreuve ? blocagePresents(epreuve) : null;
  const raisonTerminer =
    raison ??
    (blocage === 'nonSaisis'
      ? t('e10.presents.raisons.nonSaisis')
      : blocage === 'ecart' && epreuve
        ? t('e10.presents.raisons.ecart', presentsEpreuve(epreuve))
        : null);
  // Once the entry is finished, checked or lifted, a header is corrected by a request (RG-57, É-30).
  const demandePossible =
    !!epreuve &&
    (!!epreuve.enTetesTermines || !!epreuve.controlee || epreuve.anonymatLeve) &&
    (peutSaisir || can('F-25', 'V'));

  const lancerTerminer = async () => {
    try {
      await terminer.mutateAsync();
      confirmationTerminer.close();
      notifySuccess(t('e10.notifications.terminee'));
    } catch (e) {
      notifyError(e);
    }
  };

  const intervalle = epreuve?.intervalles.length
    ? epreuve.intervalles.length === 1
      ? t('e10.resume.intervalle', { premier: epreuve.intervalles[0]!.debut, dernier: epreuve.intervalles[0]!.fin })
      : t('e10.resume.intervalles', { count: epreuve.intervalles.length })
    : null;
  const nombres = epreuve ? anomaliesEpreuve(epreuve) : null;

  return (
    <>
      <PageHeader
        title={t('e10.titre')}
        subtitle={
          epreuve
            ? t('e10.sousTitre.compteurs', {
                inscrits: epreuve.inscrits,
                saisis: epreuve.compteurs.copies,
                restants: nombres?.sansEnTete ?? 0,
              })
            : t('e10.sousTitre.attente')
        }
        breadcrumbs={[{ label: t('e10.filAriane.sessions'), to: '/sessions' }, { label: t('e10.titre') }]}
        actions={
          epreuve &&
          (peutSaisir || demandePossible) && (
            <>
              {demandePossible && <BoutonDemandeCorrection contextes={[{ objet: 'EN_TETE', epreuveId: epreuve.id }]} />}
              {peutSaisir && (
                <ActionDesactivee
                  variant="default"
                  reason={raison}
                  leftSection={<Icon name="tag" size={18} />}
                  onClick={() => plage.open()}
                >
                  {t('e10.actions.plage')}
                </ActionDesactivee>
              )}
              {peutSaisir && (
                <ActionDesactivee
                  reason={raisonTerminer}
                  leftSection={<Icon name="print" size={18} />}
                  onClick={() => confirmationTerminer.open()}
                >
                  {t('e10.actions.terminer')}
                </ActionDesactivee>
              )}
            </>
          )
        }
      />

      {!courante.lienDirect && <SelecteurContexte depth="matiere" withSession />}

      {courante.attenteSelection ? (
        <div className={classes.attente}>
          <EmptyState icon="tune" title={t('e10.attente.titre')} text={t('e10.attente.texte')} />
        </div>
      ) : courante.loading ? (
        <Loading />
      ) : courante.error ? (
        <Banner tone="danger">{errorMessage(courante.error)}</Banner>
      ) : !epreuve ? (
        <div className={classes.attente}>
          <EmptyState icon="assignment" title={t('e10.sansEpreuve.titre')} text={t('e10.sansEpreuve.texte')} />
        </div>
      ) : (
        <>
          <BandeauEpreuve epreuve={epreuve} session={session}>
            <span className="fseg-puce">
              <Icon name="tag" size={18} color="var(--fseg-primary)" />
              {intervalle ?? t('e10.resume.sansIntervalle')}
            </span>
            <PucePresents epreuve={epreuve} />
          </BandeauEpreuve>

          {epreuve.enTetesTermines && (
            <Banner tone="success">
              {t('e10.terminee', {
                date: formatDate(epreuve.enTetesTermines.le),
                nom: epreuve.enTetesTermines.par ?? '—',
              })}
            </Banner>
          )}

          <div className={classes.disposition}>
            <div className={classes.principal}>
              {peutSaisir && (
                <>
                  {raison && <Banner tone="info">{raison}</Banner>}
                  <SaisieEnTete epreuve={epreuve} saisie={saisie} raison={raison} />
                  <RetourEnTete retour={saisie.retour} />
                </>
              )}
              {controle ? (
                correspondance ? (
                  <AssociationsEnTetes
                    epreuve={epreuve}
                    copies={detaillees}
                    loading={copiesQuery.isLoading}
                    peutAnnuler={!epreuve.anonymatLeve && !epreuve.controlee}
                  />
                ) : (
                  <section className={classes.carte} aria-label={t('e10.associations.titre')}>
                    <header className={classes.carteEntete}>
                      <h2 className={classes.carteTitreTexte}>{t('e10.associations.titre')}</h2>
                    </header>
                    <p className={classes.aide}>{t('e10.associations.journalisee')}</p>
                    <div>
                      <Button
                        variant="default"
                        leftSection={<Icon name="visibility" size={18} />}
                        onClick={() => setCorrespondance(true)}
                      >
                        {t('e10.associations.afficher')}
                      </Button>
                    </div>
                  </section>
                )
              ) : (
                peutSaisir && <DerniersEnTetes recents={saisie.recents} />
              )}
            </div>
            <aside className={classes.cote}>
              <CartePresents epreuve={epreuve} raison={raison} />
              <PanneauAnomalies epreuve={epreuve} controle={controle} onOuvrir={(type) => anomalie.open(type)} />
              <ListeControle epreuve={epreuve} session={session} />
            </aside>
          </div>

          <FenetreAnomalies
            epreuve={epreuve}
            type={typeAnomalie}
            copies={copiesQuery.data ? detaillees : undefined}
            error={copiesQuery.error}
            onClose={anomalie.close}
            onRattacher={controle && !epreuve.anonymatLeve ? setRattachement : undefined}
          />
          <FenetreRattachement
            epreuve={epreuve}
            anneeId={session?.anneeId}
            copie={rattachement}
            onClose={() => setRattachement(null)}
          />
          {plage.opened && peutSaisir && (
            <FenetrePlage epreuve={epreuve} anneeId={session?.anneeId} opened onClose={plage.close} />
          )}
          <ConfirmationSensible
            opened={confirmationTerminer.opened && peutSaisir && raisonTerminer === null}
            onClose={confirmationTerminer.close}
            title={t('e10.terminer.titre', { code: epreuve.codeMatiere })}
            consequences={t('e10.terminer.consequences', { restants: nombres?.sansEnTete ?? 0 })}
            confirmLabel={t('e10.actions.terminer')}
            confirmIcon="print"
            submitting={terminer.isPending}
            error={terminer.error}
            onConfirm={() => void lancerTerminer()}
          />
        </>
      )}
    </>
  );
}
