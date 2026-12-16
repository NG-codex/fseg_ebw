import type { CopieDetaillee, Epreuve, Session } from '@fseg/contrats';
import { Button, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { estDetaillee, useCopies, usePointageNotes } from '../../api/evaluations';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate, formatNote, localized } from '../../i18n/formats';
import { useDroits } from '../../droits/useDroits';
import { BadgesSignalement } from '../e10-en-tetes/BadgesSignalement';
import { signalementsCopie } from '../e10-en-tetes/controlesEnTete';
import { ETATS_PERMIS, etatPermis } from '../e10-en-tetes/useEpreuveCourante';
import { blocageControle } from './etatsEpreuve';
import classes from './PageControle.module.css';

type Props = {
  epreuve: Epreuve | undefined;
  session: Session | undefined;
  onClose: () => void;
  onControler: (epreuve: Epreuve) => void;
  controleEnCours: boolean;
  onRenvoyer: () => void;
  onCorriger: (copie: CopieDetaillee) => void;
};

/**
 * Detail of an épreuve for the examinations officer (fiche É-12): anomalies, anonymity number + mark + versions,
 * the check of the marks against the teacher's report sheet (RG-31), and the actions on the épreuve. The copies come
 * from the correspondence (F-20 V), loaded when the detail opens: the server journals that consultation.
 */
export function FenetreEpreuve({
  epreuve,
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
  if (!epreuve) return null;

  const copies = (copiesQuery.data ?? []).filter((c): c is CopieDetaillee => estDetaillee(c) && !c.annulee);
  const sansNote = copies.filter((c) => c.versionNote === 0);
  const corrigees = copies.filter((c) => c.versionNote > 1);
  const nonAutorisees = copies.filter((c) => c.composeSansAutorisation);
  const ouvert = !epreuve.anonymatLeve && etatPermis(session?.etat, ETATS_PERMIS.pointage);
  // A mark is corrected by `PUT /copies/{id}/note`, reserved to the marks entry right (F-23 E).
  const correction = ouvert && can('F-23', 'E');
  const blocage = blocageControle(epreuve, session);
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
        </>
      }
    >
      <p className={classes.compteursDetail}>
        {t('e12.detail.compteurs', {
          copies: epreuve.compteurs.copies,
          notees: epreuve.compteurs.notees,
          absentes: epreuve.compteurs.absentes,
          sansNote: epreuve.compteurs.sansNote,
        })}
      </p>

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
  );
}
