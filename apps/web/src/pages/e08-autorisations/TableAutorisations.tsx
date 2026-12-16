import type { LigneAutorisation } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { formatAmount } from '../../i18n/formats';
import { NomEtudiant } from '../e06-etudiants/NomEtudiant';
import { mentions } from './mentions';
import classes from './PageAutorisations.module.css';

type Props = { lignes: LigneAutorisation[]; autorises: boolean; onOpen: (ligne: LigneAutorisation) => void };

/** Students of one tab (mockup V22): matricule, names, total paid, threshold, remainder, mention. */
export function TableAutorisations({ lignes, autorises, onOpen }: Props) {
  const { t } = useTranslation();
  const resteClasse = (reste: number) =>
    reste === 0 ? classes.zero : autorises ? classes.owedWarning : classes.owedDanger;
  return (
    <table className={classes.table}>
      <thead>
        <tr>
          <th scope="col">{t('e08.colonnes.matricule')}</th>
          <th scope="col">{t('e08.colonnes.noms')}</th>
          <th scope="col" className={classes.right}>
            {t('e08.colonnes.totalPaye')}
          </th>
          <th scope="col" className={classes.right}>
            {t('e08.colonnes.seuil')}
          </th>
          <th scope="col" className={classes.right}>
            {t('e08.colonnes.reste')}
          </th>
          <th scope="col">{t('e08.colonnes.mention')}</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map((l) => (
          <tr
            key={l.inscriptionId}
            tabIndex={0}
            onClick={() => onOpen(l)}
            onKeyDown={(e) => e.key === 'Enter' && onOpen(l)}
          >
            <td className={`fseg-code ${classes.nowrap}`}>{l.matricule}</td>
            <td className={classes.nowrap}>
              <NomEtudiant noms={l.noms} prenoms={l.prenoms} />
            </td>
            <td className={classes.right}>{formatAmount(l.totalDroits)}</td>
            <td className={classes.right}>{formatAmount(l.seuil)}</td>
            <td className={`${classes.right} ${resteClasse(l.resteAPayer)}`}>{formatAmount(l.resteAPayer)}</td>
            <td>
              <span className={classes.badges}>
                {mentions(t, l).map((m) => (
                  <StatusBadge key={m.texte} tone={m.tone}>
                    {m.texte}
                  </StatusBadge>
                ))}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
