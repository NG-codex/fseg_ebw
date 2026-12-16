import { JeuReglesEntreeSchema, type JeuRegles } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useEcrituresJeuRegles, useJeuxRegles } from '../../api/parametrage';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useAnnee } from '../../context/annee';
import { SiDroit } from '../../droits/SiDroit';
import { useDroits } from '../../droits/useDroits';
import { formatDate } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { A_CONFIRMER, versionAffichee, versionsTriees } from './choisirVersion';
import classes from './e04.module.css';
import { FormulaireRegles } from './FormulaireRegles';
import { HistoriqueFenetre } from './HistoriqueFenetre';
import { HistoriqueVersions } from './HistoriqueVersions';
import { libelleVersion, TONS_STATUT } from './libellesVersion';
import { TesterRegle } from './TesterRegle';

/**
 * É-04 — rule set of the year (V09, v3 look): every value comes from `JeuRegles.parametres` (invariant 7). The manager (F-05 E)
 * saves a draft and submits it; the head of exams (F-05 V) validates it; the previous version is kept (« Remplacée »),
 * or frozen when marks exist (« Figée »).
 */
export function PageRegles() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee } = useAnnee();
  const [params, setParams] = useSearchParams();
  const jeux = useJeuxRegles(annee?.id);
  const versions = useMemo(() => versionsTriees(jeux.data ?? []), [jeux.data]);
  const affichee = versionAffichee(versions, params.get('version'));
  const { creer, modifier, soumettre, valider } = useEcrituresJeuRegles(annee?.id);
  const [confirmerValidation, setConfirmerValidation] = useState(false);
  const historique = params.get('historique') === '1';
  const form = useForm<JeuRegles>({ mode: 'controlled', validate: zod4Resolver(JeuReglesEntreeSchema) });

  // The form follows the version shown (selection in the history, reload after a write).
  useEffect(() => {
    if (!affichee) return;
    // Parameters checked by the server against JeuReglesSchema at every write.
    const parametres = affichee.parametres as JeuRegles;
    form.setInitialValues(parametres);
    form.setValues(parametres);
    form.resetDirty(parametres);
    form.clearErrors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [affichee?.id, jeux.dataUpdatedAt]);

  const changerParam = (cle: string, valeur: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (valeur) n.set(cle, valeur);
        else n.delete(cle);
        return n;
      },
      { replace: cle === 'version' },
    );

  const enCours = versions.find((v) => v.statut === 'BROUILLON' || v.statut === 'EN_ATTENTE');
  const enVigueur = versions.find((v) => v.statut === 'EN_VIGUEUR' || v.statut === 'FIGEE');
  const cloturee = annee?.statut === 'CLOTUREE';
  const dirty = form.isDirty();
  const statut = affichee?.statut;
  const lectureSeule = !can('F-05', 'E') || cloturee || statut === 'EN_ATTENTE';

  const raisonEnregistrer = cloturee
    ? t('e04.raisons.anneeCloturee')
    : statut === 'EN_ATTENTE'
      ? t('e04.raisons.soumise')
      : statut !== 'BROUILLON' && enCours
        ? t('e04.raisons.brouillonExistant', { version: libelleVersion(annee?.libelle ?? '', enCours.numero) })
        : !dirty && statut === 'BROUILLON'
          ? t('e04.raisons.aucuneModification')
          : null;
  const raisonSoumettre = cloturee
    ? t('e04.raisons.anneeCloturee')
    : statut !== 'BROUILLON'
      ? t('e04.raisons.pasBrouillon')
      : dirty
        ? t('e04.raisons.enregistrerAvant')
        : null;
  const raisonValider = cloturee
    ? t('e04.raisons.anneeCloturee')
    : statut !== 'EN_ATTENTE'
      ? t('e04.raisons.pasSoumise')
      : null;

  const enregistrer = form.onSubmit((valeurs) => {
    const parametres = JeuReglesEntreeSchema.parse(valeurs);
    const fini = () => notifySuccess(t('e04.brouillonEnregistre'));
    if (affichee && statut === 'BROUILLON')
      modifier.mutate({ id: affichee.id, parametres, version: affichee.version }, { onSuccess: fini });
    else
      creer.mutate(parametres, {
        onSuccess: (jeu) => {
          fini();
          changerParam('version', jeu.id);
        },
      });
  });
  const validerVersion = (motif?: string) =>
    affichee &&
    valider.mutate(
      { id: affichee.id, version: affichee.version, motif },
      {
        onSuccess: () => {
          setConfirmerValidation(false);
          notifySuccess(t('e04.validee', { version: libelleVersion(annee?.libelle ?? '', affichee.numero) }));
        },
      },
    );
  const erreur = creer.error ?? modifier.error ?? soumettre.error ?? (confirmerValidation ? null : valider.error);
  const titre = t('e04.titreAnnee', { annee: annee?.libelle ?? '' });
  // Sentence under the title (v3): status and version shown, with the way back to the current version.
  const sousTitre = affichee && annee && (
    <span className={classes.sousTitre}>
      <StatusBadge
        tone={TONS_STATUT[affichee.statut]}
        icon={affichee.statut === 'FIGEE' ? <Icon name="lock" size={14} /> : undefined}
      >
        {t(`e04.statuts.${affichee.statut}`)}
      </StatusBadge>
      <span>
        {t('e04.sousTitre', {
          version: libelleVersion(annee.libelle, affichee.numero),
          date: formatDate(affichee.dateEffet),
          auteur: affichee.creePar ?? '—',
        })}
      </span>
      {affichee.id !== versionAffichee(versions, null)?.id && (
        <Button size="compact-sm" variant="subtle" onClick={() => changerParam('version', null)}>
          {t('e04.revenirVersionCourante')}
        </Button>
      )}
    </span>
  );

  return (
    <>
      <PageHeader
        title={titre}
        subtitle={sousTitre || undefined}
        breadcrumbs={[{ label: t('menu.parametrage') }, { label: titre }]}
        actions={
          affichee && (
            <>
              <SiDroit fonction="F-05" niveau="E">
                <ActionDesactivee
                  variant="default"
                  reason={raisonEnregistrer}
                  loading={creer.isPending || modifier.isPending}
                  onClick={() => enregistrer()}
                >
                  {t('e04.enregistrerBrouillon')}
                </ActionDesactivee>
                <ActionDesactivee
                  reason={raisonSoumettre}
                  loading={soumettre.isPending}
                  onClick={() =>
                    soumettre.mutate(
                      { id: affichee.id, version: affichee.version },
                      { onSuccess: () => notifySuccess(t('e04.soumise')) },
                    )
                  }
                >
                  {t('e04.soumettre')}
                </ActionDesactivee>
              </SiDroit>
              <SiDroit fonction="F-05" niveau="V">
                <ActionDesactivee
                  reason={raisonValider}
                  loading={valider.isPending && !confirmerValidation}
                  onClick={() => (enVigueur?.statut === 'FIGEE' ? setConfirmerValidation(true) : validerVersion())}
                >
                  {t('commun.actions.valider')}
                </ActionDesactivee>
              </SiDroit>
            </>
          )
        }
      />

      {jeux.isLoading ? (
        <Loading />
      ) : !annee ? (
        <section className={classes.carte}>
          <EmptyState icon="rule" title={t('e04.sansAnnee.titre')} text={t('e04.sansAnnee.texte')} />
        </section>
      ) : !affichee ? (
        <section className={classes.carte}>
          <EmptyState
            icon="rule"
            title={t('e04.aucunJeu.titre', { annee: annee.libelle })}
            text={t('e04.aucunJeu.texte')}
          />
        </section>
      ) : (
        <>
          {statut === 'EN_ATTENTE' && can('F-05', 'E') && <Banner tone="info">{t('e04.raisons.soumise')}</Banner>}
          {statut === 'FIGEE' && can('F-05', 'E') && <Banner tone="warning">{t('e04.figeeTexte')}</Banner>}
          <ModalError error={erreur} onReload={() => jeux.refetch()} />
          <div className={classes.disposition}>
            <form className={classes.colonne} onSubmit={enregistrer} noValidate aria-label={titre}>
              {form.values.td && <FormulaireRegles form={form} aConfirmer={A_CONFIRMER} lectureSeule={lectureSeule} />}
            </form>
            <div className={classes.colonne}>
              {form.values.td && <TesterRegle anneeId={annee.id} parametres={form.values} />}
              <HistoriqueVersions
                versions={versions}
                anneeLibelle={annee.libelle}
                selectionnee={affichee.id}
                onSelect={(id) => changerParam('version', id)}
                onDetail={() => changerParam('historique', '1')}
              />
            </div>
          </div>
          <HistoriqueFenetre
            opened={historique}
            onClose={() => changerParam('historique', null)}
            versions={versions}
            anneeLibelle={annee.libelle}
            affichee={affichee}
            onSelect={(id) => changerParam('version', id)}
          />
          <ConfirmationSensible
            opened={confirmerValidation}
            onClose={() => setConfirmerValidation(false)}
            title={t('e04.confirmerValidation.titre', { version: libelleVersion(annee.libelle, affichee.numero) })}
            consequences={t('e04.confirmerValidation.consequences')}
            confirmLabel={t('commun.actions.valider')}
            confirmIcon="verified"
            requireAcknowledgement
            submitting={valider.isPending}
            error={valider.error}
            onConfirm={(motif) => validerVersion(motif)}
          />
        </>
      )}
    </>
  );
}
