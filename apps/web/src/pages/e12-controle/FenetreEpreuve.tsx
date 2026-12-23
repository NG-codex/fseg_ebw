import type { CoherenceEpreuve, CopieDetaillee, Epreuve, LeveeAnonymatResultat, Session } from '@fseg/contrats';
import { Button, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { estDetaillee, useCopies, usePointageNotes, useRenvoyerOperateur } from '../../api/evaluations';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate, formatNote, localized } from '../../i18n/formats';
import { useDroits } from '../../droits/useDroits';
import { BadgesSignalement } from '../e10-en-tetes/BadgesSignalement';
import { BoutonFeuillePresence } from '../e10-en-tetes/BoutonFeuillePresence';
import { ControlesEffectifs } from '../e10-en-tetes/ControlesEffectifs';
import { signalementsCopie } from '../e10-en-tetes/controlesEnTete';
import { bilanEffectifs } from '../e10-en-tetes/effectifs';
import { PucePresents } from '../e10-en-tetes/PucePresents';
import { ETATS_PERMIS, etatPermis } from '../e10-en-tetes/useEpreuveCourante';
import { BoutonDemandeCorrection } from '../e30-demandes-correction/BoutonDemandeCorrection';
import { ConfirmationLeveeMatiere } from './ConfirmationLeveeMatiere';
import { blocageControle, blocageLeveeEpreuve } from './etatsEpreuve';
import classes from './PageControle.module.css';

type Props = {
  epreuve: Epreuve | undefined;
  /** Coherence of the numbers of the épreuve (RG-58); absent: not read or not loaded. */
  coherence?: CoherenceEpreuve;
  session: Session | undefined;
  onClose: () => void;
  onControler: (epreuve: Epreuve) => void;
  controleEnCours: boolean;
  onRenvoyer: () => void;
  onCorriger: (copie: CopieDetaillee) => void;
};

/**
 * Detail of an épreuve for the examinations officer (fiche É-12): anomalies, anonymity number + mark + versions,
 * the check of the marks against the teacher's report sheet (RG-31), and the actions on the épreuve, among which the
 * lifting of the anonymity of this matière alone (F-26 E, once checked with both checks done). The copies come
 * from the correspondence (F-20 V), loaded when the detail opens: the server journals that consultation. The numbers
 * of the épreuve are compared in a block (RG-58) which names no student: a copy is linked on the headers screen.
 */
export function FenetreEpreuve({
  epreuve,
  coherence,
  session,
  onClose,
  onControler,
  controleEnCours,
  onRenvoyer,
  onCorriger,
}: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const copiesQuery = useCopies(epreuve?.id, !!epreuve);
  const pointer = usePointageNotes();
  const [reference, setReference] = useState('');
  const [tente, setTente] = useState(false);
  const [confirmerLevee, setConfirmerLevee] = useState(false);
  const [renvoiCible, setRenvoiCible] = useState<'EN_TETES' | 'NOTES' | null>(null);
  const renvoyerOperateur = useRenvoyerOperateur(epreuve);
  const [levee, setLevee] = useState<{
    epreuveId: string;
    resultat: LeveeAnonymatResultat['epreuves'][number] | undefined;
    sessionLevee: boolean;
  } | null>(null);
  if (!epreuve) return null;

  const copies = (copiesQuery.data ?? []).filter((c): c is CopieDetaillee => estDetaillee(c) && !c.annulee);
  const sansNote = copies.filter((c) => c.versionNote === 0);
  const corrigees = copies.filter((c) => c.versionNote > 1);
  const nonAutorisees = copies.filter((c) => c.composeSansAutorisation);
  const ouvert = !epreuve.anonymatLeve && etatPermis(session?.etat, ETATS_PERMIS.pointage);
  // A mark is corrected by `PUT /copies/{id}/note`, reserved to the marks entry right (F-23 E).
  const correction = ouvert && can('F-23', 'E');
  const blocage = blocageControle(epreuve, session);
  const blocageLevee = blocageLeveeEpreuve(epreuve, session);
  const resultatLevee = levee?.epreuveId === epreuve.id ? levee : null;
  const apresLevee = (r: LeveeAnonymatResultat) =>
    setLevee({
      epreuveId: epreuve.id,
      resultat: r.epreuves.find((x) => x.epreuveId === epreuve.id),
      sessionLevee: r.session.etat === 'ANONYMAT_LEVE',
    });
  const raisonPointage = !ouvert
    ? t('e12.raisons.etatPointage')
    : epreuve.compteurs.sansNote > 0
      ? t('e12.raisons.sansNote', { count: epreuve.compteurs.sansNote })
      : null;

  const pointerNotes = () => {
    setTente(true);
    if (reference.trim() === '') return;
    pointer.mutate(
      { epreuve, referenceFicheReport: reference.trim() },
      {
        onSuccess: () => {
          setReference('');
          setTente(false);
          notifySuccess(t('e12.notifications.notesPointees'));
        },
      },
    );
  };

  return (
    <>
      <FenetreDetail
        opened
        onClose={onClose}
        size="lg"
        title={t('e12.detail.titre', {
          code: epreuve.codeMatiere,
          intitule: localized(epreuve.intitule, epreuve.intituleEn),
        })}
        error={copiesQuery.error ?? pointer.error}
        actions={
          <>
            <BoutonFeuillePresence epreuve={epreuve} variant="subtle" />
            {/* A lifted épreuve is no longer sent back to entry: its data are corrected by a request (RG-57). */}
            {epreuve.anonymatLeve && can('F-25', 'V') && (
              <BoutonDemandeCorrection
                contextes={[
                  { objet: 'NOTE_EXAMEN', epreuveId: epreuve.id },
                  { objet: 'EN_TETE', epreuveId: epreuve.id },
                ]}
              />
            )}
            {/* RG-60: the operator concerned is sent back to entry, the other keeps their validation. */}
            {ouvert && can('F-25', 'V') && epreuve.enTetesTermines && (
              <Button
                variant="default"
                leftSection={<Icon name="undo" size={18} />}
                onClick={() => setRenvoiCible('EN_TETES')}
              >
                {t('e12.renvoiOperateur.enTetes')}
              </Button>
            )}
            {ouvert && can('F-25', 'V') && epreuve.notesTerminees && (
              <Button
                variant="default"
                leftSection={<Icon name="undo" size={18} />}
                onClick={() => setRenvoiCible('NOTES')}
              >
                {t('e12.renvoiOperateur.notes')}
              </Button>
            )}
            {epreuve.controlee && !epreuve.anonymatLeve && (
              <Button variant="default" leftSection={<Icon name="undo" size={18} />} onClick={onRenvoyer}>
                {t('e12.actions.renvoyer')}
              </Button>
            )}
            <ActionDesactivee
              reason={blocage ? t(`e12.raisons.controle.${blocage}`, { count: epreuve.compteurs.sansNote }) : null}
              leftSection={<Icon name="verified" size={18} />}
              loading={controleEnCours}
              onClick={() => onControler(epreuve)}
            >
              {t('e12.actions.controler')}
            </ActionDesactivee>
            {can('F-26', 'E') && (
              <ActionDesactivee
                color="brick"
                reason={blocageLevee ? t(`e12.leveeMatiere.raisons.${blocageLevee}`) : null}
                leftSection={<Icon name="lock_open" size={18} />}
                onClick={() => setConfirmerLevee(true)}
              >
                {t('e12.leveeMatiere.action')}
              </ActionDesactivee>
            )}
          </>
        }
      >
        {!!epreuve.alertes?.length && !epreuve.anonymatLeve && (
          <Banner tone="warning">{epreuve.alertes.map((a) => t(`alertesEpreuve.${a}`)).join(' ')}</Banner>
        )}
        {resultatLevee && (
          <Banner tone="success" icon="lock_open" title={t('e12.leveeMatiere.resultatTitre')}>
            {[
              resultatLevee.resultat &&
                t('e12.leveeMatiere.resultat', {
                  rattachees: resultatLevee.resultat.rattachees,
                  nonRattachees: resultatLevee.resultat.nonRattachees,
                }),
              resultatLevee.sessionLevee ? t('e12.leveeMatiere.sessionLevee') : null,
            ]
              .filter(Boolean)
              .join(' ')}
          </Banner>
        )}
        <div className="fseg-puces">
          <PucePresents epreuve={epreuve} />
        </div>
        <p className={classes.compteursDetail}>
          {t('e12.detail.compteurs', {
            copies: epreuve.compteurs.copies,
            notees: epreuve.compteurs.notees,
            absentes: epreuve.compteurs.absentes,
            sansNote: epreuve.compteurs.sansNote,
          })}
        </p>

        {coherence && (
          <section className={classes.bloc} aria-label={t('e12.effectifs.titre')}>
            <h3 className={classes.blocTitre}>{t('e12.effectifs.titre')}</h3>
            <ControlesEffectifs coherence={coherence} peutRattacher={can('F-20', 'V')} />
            {can('F-20') &&
              (bilanEffectifs(coherence).alertes > 0 || coherence.identification.resolution !== 'AUCUNE') && (
                <div>
                  <Button
                    component={Link}
                    to={`/sessions/${epreuve.sessionId}/epreuves/${epreuve.id}/anonymats`}
                    variant="default"
                    leftSection={<Icon name="badge" size={18} />}
                  >
                    {t('e12.effectifs.ouvrirEnTetes')}
                  </Button>
                </div>
              )}
          </section>
        )}

        <section className={classes.bloc} aria-label={t('e12.detail.pointages')}>
          <h3 className={classes.blocTitre}>{t('e12.detail.pointages')}</h3>
          <p className={classes.ligne}>
            <Icon
              name={epreuve.associationsPointees ? 'check_circle' : 'radio_button_unchecked'}
              size={18}
              color="var(--fseg-primary)"
            />
            {epreuve.associationsPointees
              ? t('e12.detail.associationsPointees', {
                  date: formatDate(epreuve.associationsPointees.le),
                  nom: epreuve.associationsPointees.par ?? '—',
                })
              : t('e12.detail.associationsAPointer')}
          </p>
          {epreuve.notesPointees ? (
            <p className={classes.ligne}>
              <Icon name="check_circle" size={18} color="var(--fseg-primary)" />
              {t('e12.detail.notesPointees', {
                reference: epreuve.notesPointees.referenceFicheReport ?? '—',
                date: formatDate(epreuve.notesPointees.le),
                nom: epreuve.notesPointees.par ?? '—',
              })}
            </p>
          ) : (
            <div className={classes.formPointage}>
              <TextInput
                label={t('e12.detail.reference')}
                placeholder={t('e12.detail.referenceExemple')}
                value={reference}
                onChange={(e) => setReference(e.currentTarget.value)}
                disabled={raisonPointage !== null}
                error={tente && reference.trim() === '' ? t('erreurs.champ.obligatoire') : undefined}
                maxLength={60}
              />
              <ActionDesactivee
                variant="outline"
                reason={raisonPointage}
                leftSection={<Icon name="fact_check" size={18} />}
                loading={pointer.isPending}
                onClick={pointerNotes}
              >
                {t('e12.actions.pointerNotes')}
              </ActionDesactivee>
            </div>
          )}
        </section>

        {(sansNote.length > 0 || corrigees.length > 0 || nonAutorisees.length > 0) && (
          <section className={classes.bloc} aria-label={t('e12.detail.anomalies')}>
            <h3 className={classes.blocTitre}>{t('e12.detail.anomalies')}</h3>
            {sansNote.length > 0 && (
              <p className={classes.ligne}>
                {t('e12.detail.sansNote', { numeros: sansNote.map((c) => c.numeroAnonymat).join(', ') })}
              </p>
            )}
            {nonAutorisees.length > 0 && (
              <p className={classes.ligne}>
                {t('e12.detail.nonAutorisees', { numeros: nonAutorisees.map((c) => c.numeroAnonymat).join(', ') })}
              </p>
            )}
            {corrigees.length > 0 && (
              <p className={classes.ligne}>
                {t('e12.detail.corrigees', { numeros: corrigees.map((c) => c.numeroAnonymat).join(', ') })}
              </p>
            )}
          </section>
        )}

        {copiesQuery.isLoading ? (
          <Loading />
        ) : (
          <table className={classes.table} aria-label={t('e12.detail.copies')}>
            <thead>
              <tr>
                <th>{t('e12.colonnes.anonymat')}</th>
                <th className={classes.droite}>{t('e12.colonnes.note')}</th>
                <th className={classes.droite}>{t('e12.colonnes.versions')}</th>
                <th>{t('e12.colonnes.signalement')}</th>
                {correction && <th aria-label={t('e12.colonnes.action')} />}
              </tr>
            </thead>
            <tbody>
              {copies.map((c) => (
                <tr key={c.id}>
                  <td className={`fseg-code ${classes.numero}`}>{c.numeroAnonymat}</td>
                  <td className={classes.droite}>
                    {c.absent ? (
                      <StatusBadge tone="neutral">{t('e11.presence.ABSENT')}</StatusBadge>
                    ) : c.versionNote === 0 ? (
                      <StatusBadge tone="warning">{t('e12.detail.sansNoteBadge')}</StatusBadge>
                    ) : (
                      formatNote(c.note)
                    )}
                  </td>
                  <td className={classes.droite}>
                    <span className={classes.secondaire}>{c.versionNote}</span>
                  </td>
                  <td>
                    <BadgesSignalement signalements={signalementsCopie(c)} />
                  </td>
                  {correction && (
                    <td className={classes.droite}>
                      <Button size="xs" variant="subtle" onClick={() => onCorriger(c)}>
                        {t('e12.actions.corriger')}
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </FenetreDetail>
      {renvoiCible && (
        <ConfirmationSensible
          opened
          onClose={() => setRenvoiCible(null)}
          title={`${t('e12.renvoiOperateur.titre')} – ${epreuve.codeMatiere}`}
          consequences={t('e12.renvoiOperateur.aide')}
          confirmLabel={t(renvoiCible === 'EN_TETES' ? 'e12.renvoiOperateur.enTetes' : 'e12.renvoiOperateur.notes')}
          confirmIcon="undo"
          requireMotif
          submitting={renvoyerOperateur.isPending}
          error={renvoyerOperateur.error}
          onConfirm={(motif) =>
            renvoyerOperateur.mutate(
              { cible: renvoiCible, motif },
              {
                onSuccess: () => {
                  setRenvoiCible(null);
                  notifySuccess(t('e12.renvoiOperateur.fait'));
                },
              },
            )
          }
        />
      )}
      <ConfirmationLeveeMatiere
        epreuve={epreuve}
        opened={confirmerLevee && blocageLevee === null}
        onClose={() => setConfirmerLevee(false)}
        onLevee={apresLevee}
      />
    </>
  );
}
