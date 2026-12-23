import type { Requete } from '@fseg/contrats';
import { Button, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRequete, useTraiterRequete } from '../../api/requetes';
import { Banner } from '../../components/Banner';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Icon } from '../../components/Icon';
import { normalizeNote, validateNote } from '../../components/noteValidation';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { formatDate, formatDateTime, formatNote } from '../../i18n/formats';
import { BlocCorrection } from './BlocCorrection';
import { aTraiter, joursRestants, TONS_STATUT } from './requetes';
import classes from './Requetes.module.css';

type Decision = 'FONDEE' | 'NON_FONDEE';

type Props = {
  requeteId: string | null;
  /** Label of the session of the request (from the sessions of the year), empty when unknown. */
  libelleSession: (sessionId: string) => string;
  onClose: () => void;
};

/**
 * Detail of a request (É-16, `lg` modal, rule 9): student, session, subject, motif, deadline, decision, and the
 * history the server serves (reception, handling). The examinations officer (F-38 V) handles a request still waiting:
 * « Fondée » with an optional proposed mark, or « Non fondée », through the sensitive confirmation and its motif
 * (the decision is final). An upheld request with a mark makes the server write a new version of the exam mark and
 * recompute the session (RG-15, invariant 6): the detail then shows the previous and new mark, the recalculation and
 * the documents to reprint.
 */
export function FenetreDetailRequete({ requeteId, libelleSession, onClose }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const query = useRequete(requeteId);
  const traitement = useTraiterRequete();
  const [note, setNote] = useState('');
  const [erreurNote, setErreurNote] = useState<string | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const r = query.data;
  const peutTraiter = !!r && can('F-38', 'V') && aTraiter(r);

  const fermer = () => {
    setNote('');
    setErreurNote(null);
    setDecision(null);
    traitement.reset();
    onClose();
  };
  const demander = (d: Decision) => {
    if (d === 'FONDEE') {
      const invalide = validateNote(note);
      setErreurNote(invalide);
      if (invalide) return;
    }
    traitement.reset();
    setDecision(d);
  };
  const confirmer = (requete: Requete, d: Decision, motif: string) =>
    traitement.mutate(
      {
        id: requete.id,
        body: {
          version: requete.version,
          decision: d,
          motif,
          ...(d === 'FONDEE' && note.trim() ? { nouvelleNote: normalizeNote(note) } : {}),
        },
      },
      {
        onSuccess: (resultat) => {
          setDecision(null);
          setNote('');
          notifySuccess(t(`e16.traitement.succes.${d}`, { numero: resultat.numero ?? '' }));
        },
      },
    );

  const jours = r ? joursRestants(r.dateLimite) : null;

  return (
    <>
      <FenetreDetail
        opened={!!requeteId}
        onClose={fermer}
        size="lg"
        title={
          r ? (
            <span>
              <span className={classes.titre}>
                {t('e16.detail.titre', { numero: r.numero ?? '', nom: r.nom })}
                <StatusBadge tone={TONS_STATUT[r.statut]}>{t(`e16.statuts.${r.statut}`)}</StatusBadge>
              </span>
              <span className={classes.sousTitre}>
                {[r.matricule, r.matiere, libelleSession(r.sessionId)].filter(Boolean).join(' · ')}
              </span>
            </span>
          ) : (
            t('e16.detail.chargement')
          )
        }
        error={query.error}
        onReload={() => void query.refetch()}
        actions={
          peutTraiter && (
            <>
              <Button
                variant="outline"
                color="brick"
                leftSection={<Icon name="block" size={18} />}
                onClick={() => demander('NON_FONDEE')}
              >
                {t('e16.traitement.nonFondee')}
              </Button>
              <Button leftSection={<Icon name="task_alt" size={18} />} onClick={() => demander('FONDEE')}>
                {t('e16.traitement.fondee')}
              </Button>
            </>
          )
        }
      >
        {r && (
          <>
            {r.statut === 'FONDEE' && !r.correction && (
              <Banner tone="info" icon="info">
                {t('e16.detail.sansCorrection')}
              </Banner>
            )}
            <dl className={classes.grille}>
              <dt>{t('e16.detail.etudiant')}</dt>
              <dd>
                {r.matricule} - {r.nom}
              </dd>
              <dt>{t('e16.detail.session')}</dt>
              <dd>{libelleSession(r.sessionId) || '-'}</dd>
              <dt>{t('e16.detail.matiere')}</dt>
              <dd>{r.matiere}</dd>
              <dt>{t('e16.detail.motif')}</dt>
              <dd>{r.motif}</dd>
              <dt>{t('e16.detail.dateLimite')}</dt>
              <dd>
                {!r.dateLimite
                  ? t('e16.detail.dateLimiteNonFixee')
                  : jours === null || !aTraiter(r)
                    ? formatDate(r.dateLimite)
                    : t('e16.detail.dateLimiteAvecDelai', {
                        date: formatDate(r.dateLimite),
                        delai: jours < 0 ? t('e16.delai.echu') : t('e16.delai.jours', { count: jours }),
                      })}
              </dd>
              {!aTraiter(r) && (
                <>
                  <dt>{t('e16.detail.decision')}</dt>
                  <dd>{t(`e16.statuts.${r.statut}`)}</dd>
                  <dt>{t('e16.detail.motifDecision')}</dt>
                  <dd>{r.decisionMotif ?? '-'}</dd>
                  {r.nouvelleNote && (
                    <>
                      <dt>{t('e16.detail.noteProposee')}</dt>
                      <dd>{t('e16.detail.noteSur20', { note: formatNote(r.nouvelleNote) })}</dd>
                    </>
                  )}
                </>
              )}
            </dl>
            <section className={classes.bloc} aria-labelledby="e16-historique">
              <h3 id="e16-historique" className={classes.blocTitre}>
                {t('e16.detail.historique')}
              </h3>
              <ul className={classes.historique}>
                <li>{t('e16.detail.recue', { date: formatDateTime(r.recueLe) })}</li>
                {r.traiteeLe && <li>{t(`e16.detail.traitee.${r.statut}`, { date: formatDateTime(r.traiteeLe) })}</li>}
                {r.traiteeLe && r.correction && (
                  <li>{t('e16.detail.noteCorrigee', { date: formatDateTime(r.traiteeLe) })}</li>
                )}
              </ul>
            </section>
            {r.correction && <BlocCorrection correction={r.correction} />}
            {peutTraiter && (
              <section className={classes.bloc} aria-labelledby="e16-decision">
                <h3 id="e16-decision" className={classes.blocTitre}>
                  {t('e16.traitement.titre')}
                </h3>
                <p className={classes.aide}>{t('e16.traitement.aide')}</p>
                <TextInput
                  label={t('e16.traitement.note')}
                  description={t('e16.traitement.noteAide')}
                  inputMode="decimal"
                  w={220}
                  value={note}
                  onChange={(e) => {
                    setNote(e.currentTarget.value);
                    setErreurNote(null);
                  }}
                  error={erreurNote}
                />
              </section>
            )}
          </>
        )}
      </FenetreDetail>
      {r && decision && (
        <ConfirmationSensible
          opened
          onClose={() => setDecision(null)}
          title={t(`e16.confirmation.titre.${decision}`, { numero: r.numero ?? '' })}
          consequences={
            decision === 'NON_FONDEE'
              ? t('e16.confirmation.nonFondee')
              : note.trim()
                ? t('e16.confirmation.fondeeAvecNote', { note: formatNote(normalizeNote(note)) })
                : t('e16.confirmation.fondeeSansNote')
          }
          confirmLabel={t(`e16.confirmation.bouton.${decision}`)}
          confirmIcon={decision === 'FONDEE' ? 'task_alt' : 'block'}
          requireMotif
          submitting={traitement.isPending}
          error={traitement.error}
          onConfirm={(motif) => confirmer(r, decision, motif)}
        />
      )}
    </>
  );
}
