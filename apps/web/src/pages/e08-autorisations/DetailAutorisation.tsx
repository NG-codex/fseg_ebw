import type { LigneAutorisation } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { FenetreDetail } from '../../components/FenetreDetail';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { formatAmount, formatDate } from '../../i18n/formats';
import { libelleEtudiant } from '../e07-inscriptions/libelles';
import { mentions } from './mentions';
import classes from './PageAutorisations.module.css';

type Props = { ligne: LigneAutorisation; semestre: number; onClose: () => void };

/** Permission of one student for the semester (rule 9, size md), with a link to his financial situation (É-07). */
export function DetailAutorisation({ ligne, semestre, onClose }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  return (
    <FenetreDetail
      opened
      onClose={onClose}
      size="md"
      title={libelleEtudiant(ligne)}
      actions={
        <>
          <Button variant="default" onClick={onClose}>
            {t('commun.actions.fermer')}
          </Button>
          {can('F-14') && (
            <Button component={Link} to={`/inscriptions/${ligne.inscriptionId}`}>
              {t('e08.detail.ouvrirSituation')}
            </Button>
          )}
        </>
      }
    >
      <dl className={classes.details}>
        <div>
          <dt>{t('e08.detail.semestre')}</dt>
          <dd>{t('e08.filtres.semestreN', { semestre })}</dd>
        </div>
        <div>
          <dt>{t('e08.detail.autorise')}</dt>
          <dd>
            <StatusBadge tone={ligne.autorise ? 'success' : 'danger'}>
              {t(ligne.autorise ? 'commun.oui' : 'commun.non')}
            </StatusBadge>
          </dd>
        </div>
        <div>
          <dt>{t('e08.colonnes.totalPaye')}</dt>
          <dd>{formatAmount(ligne.totalDroits)}</dd>
        </div>
        <div>
          <dt>{t('e08.colonnes.seuil')}</dt>
          <dd>{formatAmount(ligne.seuil)}</dd>
        </div>
        <div>
          <dt>{t('e08.colonnes.reste')}</dt>
          <dd>{formatAmount(ligne.resteAPayer)}</dd>
        </div>
        <div>
          <dt>{t('e08.detail.moratoire')}</dt>
          <dd>
            {ligne.moratoire
              ? t(ligne.moratoire.valide ? 'e08.detail.moratoireValide' : 'e08.detail.moratoireNonValide', {
                  reference: ligne.moratoire.referenceDecision,
                  date: formatDate(ligne.moratoire.echeance),
                })
              : t('commun.aucun')}
          </dd>
        </div>
        <div className={classes.wide}>
          <dt>{t('e08.colonnes.mention')}</dt>
          <dd className={classes.badges}>
            {mentions(t, ligne).map((m) => (
              <StatusBadge key={m.texte} tone={m.tone}>
                {m.texte}
              </StatusBadge>
            ))}
          </dd>
        </div>
      </dl>
    </FenetreDetail>
  );
}
