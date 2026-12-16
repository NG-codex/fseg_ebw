import type { LigneProgramme } from '@fseg/contrats';
import { ActionIcon, Tooltip } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge, type Tone } from '../../components/StatusBadge';
import { formatNote, localized } from '../../i18n/formats';
import classes from './e22.module.css';
import { formatCredits, type BlocNiveau } from './programme';

const TON: Record<LigneProgramme['type'], Tone> = { REPRISE: 'warning', COURANTE: 'info', DETTE: 'danger' };

type Props = {
  bloc: BlocNiveau;
  /** Withdraw or exempt a line (F-58 E, programme not validated); absent: no action column. */
  onRetirer?: (ligne: LigneProgramme) => void;
};

/**
 * One level of the programme (V26): matières to sit (Reprise, Courante or Dette), then the exempted ones
 * (acquired, locked) and the withdrawn ones (struck through, never deleted: invariant 12).
 */
export function BlocProgramme({ bloc, onRetirer }: Props) {
  const { t } = useTranslation();
  const niveau = bloc.niveau;
  const ligne = (l: LigneProgramme, etat: 'aComposer' | 'dispensee' | 'annulee') => (
    <tr
      key={l.id}
      className={etat === 'dispensee' ? classes.ligneDispensee : etat === 'annulee' ? classes.ligneAnnulee : undefined}
    >
      <td className={`fseg-code ${classes.code}`}>{l.code}</td>
      <td>
        <span className={etat === 'aComposer' ? classes.nom : undefined}>{localized(l.intitule, l.intituleEn)}</span>
        {l.type === 'DETTE' && etat === 'aComposer' && (
          <span className={classes.mention}>
            {t('e22.programme.mentionDette', { niveau })}
            {l.referencePv ? ` ${t('e22.programme.pv', { reference: l.referencePv })}` : ''}
          </span>
        )}
        {l.noteTdReportee !== null && etat === 'aComposer' && (
          <span className={classes.mention}>
            {t('e22.programme.tdReporte', { note: formatNote(l.noteTdReportee) })}
          </span>
        )}
        {etat === 'annulee' && l.motif && (
          <span className={classes.mention}>{t('e22.programme.retiree', { motif: l.motif })}</span>
        )}
      </td>
      <td className={`fseg-code ${classes.codes}`}>{l.ue}</td>
      <td className={classes.court}>{t('e22.programme.semestre', { n: l.semestre })}</td>
      <td className={classes.droite}>{formatCredits(l.credits)}</td>
      <td>
        {etat === 'dispensee' ? (
          <span className={classes.verrou}>
            <Icon name="lock" size={16} />
            {l.acquis
              ? t('e22.programme.acquise', { note: formatNote(l.acquis.noteFinale), annee: l.acquis.annee })
              : t('e22.programme.dispensee', { motif: l.motif ?? '' })}
          </span>
        ) : etat === 'annulee' ? (
          <StatusBadge tone="neutral">{t('e22.programme.retireeBadge')}</StatusBadge>
        ) : (
          <StatusBadge tone={TON[l.type]}>{t(`e22.types.${l.type}`)}</StatusBadge>
        )}
      </td>
      {onRetirer && (
        <td className={classes.droite}>
          {etat === 'aComposer' && (
            <Tooltip label={t('e22.retrait.titre', { code: l.code })}>
              <ActionIcon
                variant="subtle"
                color="grey"
                aria-label={t('e22.retrait.titre', { code: l.code })}
                onClick={() => onRetirer(l)}
              >
                <Icon name="remove_circle_outline" size={18} />
              </ActionIcon>
            </Tooltip>
          )}
        </td>
      )}
    </tr>
  );

  return (
    <div className={classes.bloc}>
      <div className={`${classes.blocTete} ${bloc.inscription ? classes.blocInscription : classes.blocDette}`}>
        <span>
          {bloc.inscription
            ? t('e22.programme.blocInscription', { niveau })
            : t('e22.programme.blocDettes', { niveau })}
        </span>
        <span className={classes.blocTotal}>
          {bloc.inscription
            ? t('e22.programme.sousTotalInscription', {
                count: bloc.aComposer.length,
                dispenses: bloc.dispensees.length,
              })
            : t('e22.programme.sousTotalDettes', { count: bloc.aComposer.length })}
        </span>
      </div>
      <table className={classes.table}>
        <thead>
          <tr>
            <th scope="col">{t('e22.programme.colonnes.code')}</th>
            <th scope="col">{t('e22.programme.colonnes.matiere')}</th>
            <th scope="col">{t('e22.programme.colonnes.ue')}</th>
            <th scope="col">{t('e22.programme.colonnes.semestre')}</th>
            <th scope="col" className={classes.droite}>
              {t('e22.programme.colonnes.credits')}
            </th>
            <th scope="col">{t('e22.programme.colonnes.nature')}</th>
            {onRetirer && <th scope="col" className={classes.case} aria-label={t('e22.programme.colonnes.actions')} />}
          </tr>
        </thead>
        <tbody>
          {bloc.aComposer.map((l) => ligne(l, 'aComposer'))}
          {bloc.dispensees.map((l) => ligne(l, 'dispensee'))}
          {bloc.annulees.map((l) => ligne(l, 'annulee'))}
        </tbody>
      </table>
    </div>
  );
}
