import { Button, Switch, TextInput } from '@mantine/core';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  useCommanderListe,
  useNotesEpreuve,
  useTelechargerListeEpreuve,
  useTerminerNotes,
} from '../../api/evaluations';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import type { GrilleSaisieHandle } from '../../components/GrilleSaisie';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifyError, notifySuccess } from '../../components/notifications';
import { SelecteurContexte } from '../../components/SelecteurContexte';
import { StaleVersionBanner } from '../../components/StaleVersionBanner';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { BoutonDemandeCorrection } from '../e30-demandes-correction/BoutonDemandeCorrection';
import { errorMessage } from '../../api/client';
import { ModeCalculSession } from '../../components/ModeCalculSession';
import { BandeauEpreuve } from '../e10-en-tetes/BandeauEpreuve';
import { ETATS_PERMIS, etatPermis, useEpreuveCourante } from '../e10-en-tetes/useEpreuveCourante';
import { FenetreCorrections } from './FenetreCorrections';
import { GrilleNotesExamen } from './GrilleNotesExamen';
import classes from './PageNotesExamen.module.css';
import { estNotee } from './planNotesExamen';
import { useSaisieNotesExamen } from './useSaisieNotesExamen';

/**
 * É-11 — Exam marks by anonymity number (mockups V29, V42, v3 "Saisie des notes": context chips above the grid,
 * anonymity numbers in fixed-width figures): fast keyboard entry of the marks of an épreuve,
 * without ever showing or asking for the student's identity (invariant 3): the grid comes from
 * `GET /epreuves/{id}/notes`, checked against its strict schema. F-23 (entry), F-24 (control list).
 * The grid is read with F-23 L only: without it (examinations officer), the grid is not asked for and a note says
 * what the screen is for and where to act; the control list can still be printed when the account may produce it.
 */
export function PageNotesExamen() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const courante = useEpreuveCourante();
  const { epreuve, session } = courante;
  const lireNotes = can('F-23');
  const vueQuery = useNotesEpreuve(epreuve?.id, lireNotes);
  const vue = vueQuery.data;
  const copies = useMemo(() => vue?.copies ?? [], [vue]);
  const saisie = useSaisieNotesExamen(epreuve?.id, copies);
  const imprimer = useCommanderListe();
  const telecharger = useTelechargerListeEpreuve();
  const terminer = useTerminerNotes(epreuve?.id);
  const grille = useRef<GrilleSaisieHandle>(null);

  const [doubleSaisie, setDoubleSaisie] = useState(true);
  // "Without a mark only": the list is frozen when the filter is switched on, so that a row does not vanish while typing.
  const [filtre, setFiltre] = useState<Set<string> | null>(null);
  const [allerA, setAllerA] = useState('');
  const [introuvable, setIntrouvable] = useState(false);
  const [cible, setCible] = useState<string | null>(null);

  const lignes = filtre ? copies.filter((c) => filtre.has(c.id)) : copies;
  // Counters of the grid, or of the épreuve when the grid is not read (account without F-23).
  const compteurs = vue?.compteurs ?? (lireNotes ? undefined : epreuve?.compteurs);
  const sansNote = compteurs?.sansNote ?? 0;
  const notees = (compteurs?.notees ?? 0) + (compteurs?.absentes ?? 0);
  // `POST /editions` LISTE_NOTES_ANONYMAT: F-24 E or F-25 V, and the production right F-44 E (editions service).
  const peutImprimer = (can('F-24', 'E') || can('F-25', 'V')) && can('F-44', 'E');
  const peutControler = can('F-25') || can('F-26');

  useEffect(() => {
    if (cible && grille.current?.focusRow(cible)) setCible(null);
  }, [cible, lignes]);

  const peutSaisir = can('F-23', 'E');
  const close =
    !!vue &&
    (vue.contexte.notesValidees ||
      !!epreuve?.anonymatLeve ||
      !etatPermis(vue.contexte.etatSession, ETATS_PERMIS.notes));
  const lectureSeule = !peutSaisir || close;
  const raisonLecture = close ? t('e11.lectureSeule.close') : null;
  const fini = (pret: boolean) =>
    notifySuccess(t(pret ? 'e11.notifications.listeTelechargee' : 'e11.notifications.listeEnPreparation'));

  const allerAuNumero = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const texte = allerA.trim().toUpperCase();
    const trouvee =
      copies.find((c) => c.numeroAnonymat.toUpperCase() === texte) ??
      copies.find((c) => c.numeroAnonymat.toUpperCase().endsWith(texte));
    setIntrouvable(!trouvee);
    if (!trouvee) return;
    if (filtre && !filtre.has(trouvee.id)) setFiltre(null);
    setCible(trouvee.id);
  };

  const lancerTerminer = async () => {
    try {
      await grille.current?.flush();
      const resultat = await terminer.mutateAsync(epreuve?.version);
      notifySuccess(t('e11.notifications.terminee'));
      const liste = resultat.listesControle.notes;
      if (liste && can('F-24'))
        fini(await telecharger.mutateAsync({ editionId: liste.editionId, nom: `${liste.reference ?? 'notes'}.pdf` }));
    } catch (e) {
      notifyError(e);
    }
  };

  const imprimerListe = () =>
    epreuve &&
    imprimer.mutate(
      { type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuve: epreuve.id } },
      { onSuccess: fini, onError: notifyError },
    );

  // Marks finished, checked or lifted: a mark is corrected by a request, by anonymity number (RG-57, É-30).
  const demandePossible =
    !!epreuve &&
    (!!vue?.contexte.notesTerminees || close || !!epreuve.notesTerminees || epreuve.anonymatLeve) &&
    (peutSaisir || can('F-25', 'V'));

  const raisonTerminer = !epreuve
    ? null
    : lectureSeule
      ? (raisonLecture ?? t('e11.lectureSeule.consultation'))
      : sansNote > 0
        ? t('e11.raisons.sansNote', { count: sansNote })
        : null;

  return (
    <>
      <PageHeader
        title={t('e11.titre')}
        subtitle={
          epreuve && compteurs
            ? t('e11.sousTitre.compteurs', { copies: vue ? copies.length : compteurs.copies, notees, sansNote })
            : t('e11.sousTitre.anonyme')
        }
        breadcrumbs={[{ label: t('e11.filAriane.sessions'), to: '/sessions' }, { label: t('e11.filAriane.page') }]}
        actions={
          epreuve &&
          (peutImprimer || demandePossible) && (
            <>
              {demandePossible && (
                <BoutonDemandeCorrection contextes={[{ objet: 'NOTE_EXAMEN', epreuveId: epreuve.id }]} />
              )}
              {peutImprimer && (
                <Button
                  variant="default"
                  leftSection={<Icon name="print" size={18} />}
                  loading={imprimer.isPending}
                  onClick={imprimerListe}
                >
                  {t('e11.actions.imprimer')}
                </Button>
              )}
              {peutImprimer && (
                <ActionDesactivee
                  variant="default"
                  reason={t('e11.raisons.excelIndisponible')}
                  leftSection={<Icon name="download" size={18} />}
                >
                  {t('e11.actions.exporterExcel')}
                </ActionDesactivee>
              )}
            </>
          )
        }
      />

      {!lireNotes && (
        <Banner
          tone="info"
          title={t('e11.sansSaisie.titre')}
          action={
            peutControler && (
              <Button
                component={Link}
                to={courante.sessionId ? `/sessions/${courante.sessionId}/controle` : '/evaluations/controle'}
                size="xs"
                variant="default"
              >
                {t('e11.sansSaisie.ouvrirControle')}
              </Button>
            )
          }
        >
          {[
            t('e11.sansSaisie.texte'),
            peutImprimer ? t('e11.sansSaisie.imprimer') : null,
            peutControler ? t('e11.sansSaisie.controle') : null,
          ]
            .filter(Boolean)
            .join(' ')}
        </Banner>
      )}
      {!courante.lienDirect && (
        <SelecteurContexte
          depth="matiere"
          withSession
          matiereStatus={(id) => {
            const code = courante.codeDe(id);
            const e = code ? courante.epreuves.find((x) => x.codeMatiere === code) : undefined;
            return e ? t('e11.selecteur.statut', { copies: e.compteurs.copies, sansNote: e.compteurs.sansNote }) : null;
          }}
        />
      )}
      {epreuve && <BandeauEpreuve epreuve={epreuve} session={session} anonyme />}
      <ModeCalculSession mode={session?.modeCalcul} rattrapage={session?.type === 'RATTRAPAGE'} />

      {courante.attenteSelection ? (
        <div className={classes.attente}>
          <EmptyState icon="tune" title={t('e11.attente.titre')} text={t('e11.attente.texte')} />
        </div>
      ) : courante.loading || vueQuery.isLoading ? (
        <Loading />
      ) : courante.error || vueQuery.error ? (
        <Banner tone="danger">{errorMessage(courante.error ?? vueQuery.error)}</Banner>
      ) : !epreuve ? (
        <div className={classes.attente}>
          <EmptyState icon="assignment" title={t('e11.sansEpreuve.titre')} text={t('e11.sansEpreuve.texte')} />
        </div>
      ) : !lireNotes ? null : (
        <>
          {raisonLecture && <Banner tone="info">{raisonLecture}</Banner>}
          {vue?.contexte.notesTerminees && !close && <Banner tone="success">{t('e11.terminee')}</Banner>}
          {vue && <EmargesNotes emarges={vue.compteurs.emarges ?? null} notes={vue.compteurs.notees} />}
          {saisie.perimee && <StaleVersionBanner onReload={() => void saisie.recharger()} />}
          {!!saisie.erreur && <Banner tone="danger">{errorMessage(saisie.erreur)}</Banner>}

          <section className={classes.barre} aria-label={t('e11.aria.barre')}>
            <div className={classes.controles}>
              <Switch
                checked={doubleSaisie}
                onChange={(e) => setDoubleSaisie(e.currentTarget.checked)}
                label={t('e11.doubleSaisie')}
                disabled={lectureSeule}
              />
              <Switch
                checked={filtre !== null}
                onChange={(e) =>
                  setFiltre(
                    e.currentTarget.checked ? new Set(copies.filter((c) => !estNotee(c)).map((c) => c.id)) : null,
                  )
                }
                label={t('e11.sansNoteUniquement')}
              />
            </div>
            <label className={classes.allerA}>
              <span>{t('e11.allerA.libelle')}</span>
              <TextInput
                value={allerA}
                onChange={(e) => {
                  setAllerA(e.currentTarget.value);
                  setIntrouvable(false);
                }}
                onKeyDown={allerAuNumero}
                placeholder={t('e11.allerA.exemple')}
                error={introuvable ? t('e11.allerA.introuvable') : undefined}
                w={140}
                classNames={{ input: 'fseg-code' }}
                aria-label={t('e11.allerA.libelle')}
              />
            </label>
          </section>

          {copies.length === 0 ? (
            <EmptyState icon="description" title={t('e11.vide.titre')} text={t('e11.vide.texte')} />
          ) : (
            <div onFocusCapture={saisie.suivreFocus}>
              <GrilleNotesExamen
                key={saisie.generation}
                ref={grille}
                copies={lignes}
                saisies={saisie.saisies}
                doubleSaisie={doubleSaisie && !lectureSeule}
                readOnly={lectureSeule}
                onSave={saisie.onSave}
                footer={
                  peutSaisir && (
                    <ActionDesactivee
                      reason={raisonTerminer}
                      leftSection={<Icon name="print" size={18} />}
                      loading={terminer.isPending || telecharger.isPending}
                      onClick={() => void lancerTerminer()}
                    >
                      {t('e11.actions.terminer')}
                    </ActionDesactivee>
                  )
                }
              />
            </div>
          )}
          <FenetreCorrections demande={saisie.demande} />
        </>
      )}
    </>
  );
}

/** RG-59: number of signatures on the attendance sheet (a number, no name) and the gap with the marks: a warning. */
function EmargesNotes({ emarges, notes }: { emarges: number | null; notes: number }) {
  const { t } = useTranslation();
  if (emarges === null) return <Banner tone="info">{t('e11.emarges.nonSaisi')}</Banner>;
  if (notes > 0 && notes !== emarges)
    return <Banner tone="warning">{t('e11.emarges.ecart', { notes, emarges })}</Banner>;
  return <p className={classes.emarges}>{t('e11.emarges.libelle', { n: emarges })}</p>;
}
