import type { EtatSession } from '@fseg/contrats';
import { Button, Switch } from '@mantine/core';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useCommanderListe, useNotesTd, useTerminerNotesTd, useValiderNotesTd } from '../../api/evaluations';
import { useFormations } from '../../api/referentiel';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { EmptyState } from '../../components/EmptyState';
import type { GrilleSaisieHandle } from '../../components/GrilleSaisie';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifyError, notifySuccess } from '../../components/notifications';
import { SelecteurContexte } from '../../components/SelecteurContexte';
import { StaleVersionBanner } from '../../components/StaleVersionBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { useContextSelection } from '../../components/useContextSelection';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { formatDate, localized } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { FenetreCorrections } from '../e11-notes-examen/FenetreCorrections';
import { formatMax } from '../e11-notes-examen/saisieNotes';
import { GrilleNotesTd } from './GrilleNotesTd';
import classes from './PageNotesTd.module.css';
import { useSaisieNotesTd } from './useSaisieNotesTd';

/** Session states from the lifting of anonymity on: TD marks no longer change here. */
const APRES_LEVEE: readonly string[] = [
  'ANONYMAT_LEVE',
  'CALCULEE',
  'PV_PROVISOIRE',
  'DELIBEREE',
  'PUBLIEE',
  'VERROUILLEE',
] satisfies EtatSession[];

/**
 * É-09 — TD marks of a matière (mockups V27, V27b): nominative entry (F-16) or Excel import (F-17), validation by
 * the examinations officer (F-18), printed control list (F-19, RG-53). What the account may do on the matière
 * (perimeter, session state, validation) is given by the server with the grid; marks stay decimal strings.
 */
export function PageNotesTd() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const navigate = useNavigate();
  const { selection } = useContextSelection();
  const { annee } = useAnnee();
  const { data: formations = [] } = useFormations(annee?.id);
  const matiereId = selection.matiere;
  const query = useNotesTd(matiereId);
  const grille = query.data;
  const saisie = useSaisieNotesTd(grille);
  const valider = useValiderNotesTd(matiereId);
  const terminer = useTerminerNotesTd(matiereId);
  const imprimer = useCommanderListe();
  const confirmation = useUrlModal('valider');
  const grid = useRef<GrilleSaisieHandle>(null);
  // "Missing only": frozen when switched on, so that a row does not vanish while typing.
  const [filtre, setFiltre] = useState<Set<string> | null>(null);

  const lignes = useMemo(() => grille?.lignes ?? [], [grille]);
  const affichees = filtre ? lignes.filter((l) => filtre.has(l.inscriptionId)) : lignes;
  const compteurs = grille?.compteurs;
  const validee = grille?.etat.statut === 'VALIDEE';
  const droits = grille?.droits;
  const modifiable = !!droits && (validee ? droits.corrigerApresValidation : droits.saisir);
  const etatSession = grille?.session?.etat;
  const raisonLecture = !grille
    ? null
    : validee && !droits?.corrigerApresValidation
      ? t('e09.lectureSeule.validee')
      : !modifiable
        ? t(
            etatSession && APRES_LEVEE.includes(etatSession)
              ? 'e09.lectureSeule.anonymatLeve'
              : 'e09.lectureSeule.consultation',
          )
        : null;
  const raisonManquantes =
    compteurs && compteurs.manquants > 0 ? t('e09.raisons.manquantes', { count: compteurs.manquants }) : null;
  const raisonValider = validee
    ? t('e09.raisons.dejaValidee')
    : (grille?.raisonsNonValidable[0]?.message ?? (droits?.valider ? null : t('e09.lectureSeule.consultation')));

  const formation = formations.find((f) => f.id === selection.formation);
  const intituleMatiere =
    grille && `${grille.matiere.code} ${localized(grille.matiere.intitule, grille.matiere.intituleEn)}`;
  const titre = grille
    ? [
        t('e09.titre'),
        intituleMatiere,
        formation ? localized(formation.niveau.libelle, formation.niveau.libelleEn) : grille.matiere.formation,
        t('contexte.semestreN', { n: grille.matiere.semestre }),
      ].join(' – ')
    : t('e09.titre');

  const commanderListe = async () => {
    if (!grille) return;
    const pret = await imprimer.mutateAsync({ type: 'NOTES_TD', parametres: { matiere: grille.matiere.id } });
    notifySuccess(t(pret ? 'e09.notifications.listeTelechargee' : 'e09.notifications.listeEnPreparation'));
  };

  const lancerTerminer = async () => {
    try {
      await grid.current?.flush();
      await terminer.mutateAsync(grille?.etat.version || undefined);
      notifySuccess(t('e09.notifications.terminee'));
      if (can('F-19')) await commanderListe();
    } catch (e) {
      notifyError(e);
    }
  };

  const bornes = grille?.matiere.bornes;

  return (
    <>
      <PageHeader
        title={titre}
        breadcrumbs={[
          { label: t('e09.titre'), to: grille ? '/evaluations/td' : undefined },
          ...(intituleMatiere ? [{ label: intituleMatiere }] : []),
        ]}
        actions={
          <>
            {can('F-17', 'E') && (
              <ActionDesactivee
                variant="default"
                reason={!grille ? t('e09.raisons.choisirMatiere') : droits?.importer ? null : raisonLecture}
                leftSection={<Icon name="upload_file" size={18} />}
                onClick={() => grille && navigate(`/imports/nouveau?type=NOTES_TD&matiere=${grille.matiere.id}`)}
              >
                {t('e09.actions.importer')}
              </ActionDesactivee>
            )}
            {can('F-19') && grille && (
              <Button
                variant="default"
                leftSection={<Icon name="print" size={18} />}
                loading={imprimer.isPending}
                onClick={() => void commanderListe().catch(notifyError)}
              >
                {t('e09.actions.imprimer')}
              </Button>
            )}
            {(can('F-16', 'E') || can('F-18', 'V')) && (
              <ActionDesactivee
                variant="outline"
                reason={!grille ? t('e09.raisons.choisirMatiere') : modifiable ? null : raisonLecture}
                leftSection={<Icon name="save" size={18} />}
                onClick={() => void grid.current?.flush()}
              >
                {t('e09.actions.enregistrer')}
              </ActionDesactivee>
            )}
            {can('F-18', 'V') && (
              <ActionDesactivee
                reason={!grille ? t('e09.raisons.choisirMatiere') : raisonValider}
                leftSection={<Icon name="check_circle" size={18} />}
                onClick={() => confirmation.open()}
              >
                {t('e09.actions.valider')}
              </ActionDesactivee>
            )}
          </>
        }
      />

      <SelecteurContexte depth="matiere" />

      {!matiereId ? (
        <EmptyState icon="tune" title={t('e09.attente.titre')} text={t('e09.attente.texte')} />
      ) : query.isLoading ? (
        <Loading />
      ) : query.error || !grille || !compteurs || !bornes ? (
        <Banner tone="danger">{errorMessage(query.error)}</Banner>
      ) : (
        <>
          {grille.etat.validee && (
            <Banner tone="success">
              {t('e09.validee', { nom: grille.etat.validee.par ?? '—', date: formatDate(grille.etat.validee.le) })}
              {modifiable && ` ${t('e09.correctionApresValidation')}`}
            </Banner>
          )}
          {raisonLecture && !grille.etat.validee && <Banner tone="info">{raisonLecture}</Banner>}
          {grille.etat.terminee && (
            <Banner tone="info">
              {t('e09.terminee', { nom: grille.etat.terminee.par ?? '—', date: formatDate(grille.etat.terminee.le) })}
            </Banner>
          )}
          {saisie.perimee && <StaleVersionBanner onReload={() => void saisie.recharger()} />}
          {!!saisie.erreur && <Banner tone="danger">{errorMessage(saisie.erreur)}</Banner>}

          <section className={classes.synthese} aria-label={t('e09.aria.synthese')}>
            <div className={classes.compteur}>
              <Icon name="calculate" size={22} color="var(--fseg-primary)" />
              <span>
                {t('e09.compteur', {
                  total: compteurs.etudiants,
                  notees: compteurs.saisis,
                  manquantes: compteurs.manquants,
                })}
              </span>
              {grille.matiere.modeTd === 'CC_SEUL' && (
                <StatusBadge tone="success">
                  {t('e09.ccSeul', { max: formatMax(String(bornes.controleContinuMax)) })}
                </StatusBadge>
              )}
            </div>
            <div className={classes.aide}>
              <Switch
                size="sm"
                checked={filtre !== null}
                onChange={(e) =>
                  setFiltre(
                    e.currentTarget.checked
                      ? new Set(lignes.filter((l) => l.total === null).map((l) => l.inscriptionId))
                      : null,
                  )
                }
                label={t('e09.manquantesSeulement')}
              />
              <span>
                {grille.matiere.modeTd === 'CC_SEUL'
                  ? t('e09.aideCcSeul', { max: formatMax(String(bornes.controleContinuMax)) })
                  : t('e09.aide', {
                      presence: formatMax(String(bornes.presenceMax ?? 0)),
                      cc: formatMax(String(bornes.controleContinuMax)),
                    })}
              </span>
            </div>
          </section>

          {lignes.length === 0 ? (
            <EmptyState icon="group" title={t('e09.vide.titre')} text={t('e09.vide.texte')} />
          ) : (
            <GrilleNotesTd
              key={saisie.generation}
              ref={grid}
              grille={grille}
              lignes={affichees}
              readOnly={!modifiable}
              onSave={saisie.onSave}
              footer={
                can('F-16', 'E') && (
                  <ActionDesactivee
                    reason={droits?.terminer ? raisonManquantes : raisonLecture}
                    leftSection={<Icon name="print" size={18} />}
                    loading={terminer.isPending || imprimer.isPending}
                    onClick={() => void lancerTerminer()}
                  >
                    {t('e09.actions.terminer')}
                  </ActionDesactivee>
                )
              }
            />
          )}
          <FenetreCorrections demande={saisie.demande} />
          <ConfirmationSensible
            opened={confirmation.opened}
            onClose={confirmation.close}
            title={t('e09.validation.titre', { code: grille.matiere.code })}
            consequences={t('e09.validation.consequences', { nombre: compteurs.saisis })}
            confirmLabel={t('e09.actions.valider')}
            confirmIcon="check_circle"
            requireAcknowledgement
            submitting={valider.isPending}
            error={valider.error}
            onConfirm={() =>
              valider.mutate(grille.etat.version || undefined, {
                onSuccess: () => {
                  confirmation.close();
                  notifySuccess(t('e09.notifications.validee'));
                },
              })
            }
          />
        </>
      )}
    </>
  );
}
