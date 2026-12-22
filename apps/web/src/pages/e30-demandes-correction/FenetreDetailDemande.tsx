import type { DemandeCorrection } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useActionDemande, useDemandeCorrection, type ActionDemande } from '../../api/demandesCorrection';
import { Banner } from '../../components/Banner';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Icon } from '../../components/Icon';
import { isMotifValid } from '../../components/motif';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../i18n/formats';
import classes from './DemandesCorrection.module.css';
import { estPvDefinitif, texteCible, texteValeurs, TONS_STATUT } from './valeursDemande';

type Props = { demandeId: string | null; onClose: () => void };

/**
 * Detail of a correction request (É-30, `lg` modal): before / after, motif, author, decision; the buttons the server
 * allows on it (`actions`): apply (exam data, corrected by the server), mark handled (maquette, institution,
 * corrected in their screens), refuse (motif required), cancel (its author, while pending). The comment is
 * optional to apply or mark handled, required to refuse.
 */
export function FenetreDetailDemande({ demandeId, onClose }: Props) {
  const { t } = useTranslation();
  const query = useDemandeCorrection(demandeId);
  const action = useActionDemande();
  const [commentaire, setCommentaire] = useState('');
  const [refus, setRefus] = useState(false);
  const d = query.data;

  const fermer = () => {
    setCommentaire('');
    setRefus(false);
    action.reset();
    onClose();
  };
  const lancer = (demande: DemandeCorrection, nom: ActionDemande) => {
    if (nom === 'refuser' && !isMotifValid(commentaire)) {
      setRefus(true);
      return;
    }
    action.mutate(
      { demande, action: nom, motif: commentaire.trim() || undefined },
      {
        onSuccess: (resultat) => {
          notifySuccess(t(`e30.notifications.${nom}`, { numero: resultat.numero }));
          fermer();
        },
      },
    );
  };
  const commentaireValide = commentaire.trim() === '' || isMotifValid(commentaire);
  const actionsPossibles = d ? (['appliquer', 'traiter', 'refuser'] as const).filter((a) => d.actions[a]) : [];

  return (
    <FenetreDetail
      opened={!!demandeId}
      onClose={fermer}
      size="lg"
      title={d ? t('e30.detail.titre', { numero: d.numero }) : t('e30.detail.chargement')}
      error={query.error ?? action.error}
      onReload={() => void query.refetch()}
      actions={
        d && (
          <>
            {d.actions.annuler && (
              <Button
                variant="default"
                leftSection={<Icon name="close" size={18} />}
                loading={action.isPending && action.variables?.action === 'annuler'}
                onClick={() => lancer(d, 'annuler')}
              >
                {t('demandesCorrection.actions.annuler')}
              </Button>
            )}
            {d.actions.refuser && (
              <Button
                variant="outline"
                color="brick"
                leftSection={<Icon name="block" size={18} />}
                loading={action.isPending && action.variables?.action === 'refuser'}
                onClick={() => lancer(d, 'refuser')}
              >
                {t('demandesCorrection.actions.refuser')}
              </Button>
            )}
            {d.actions.traiter && (
              <Button
                leftSection={<Icon name="task_alt" size={18} />}
                disabled={!commentaireValide}
                loading={action.isPending && action.variables?.action === 'traiter'}
                onClick={() => lancer(d, 'traiter')}
              >
                {t('demandesCorrection.actions.traiter')}
              </Button>
            )}
            {d.actions.appliquer && (
              <Button
                leftSection={<Icon name="published_with_changes" size={18} />}
                disabled={!commentaireValide}
                loading={action.isPending && action.variables?.action === 'appliquer'}
                onClick={() => lancer(d, 'appliquer')}
              >
                {t('demandesCorrection.actions.appliquer')}
              </Button>
            )}
          </>
        )
      }
    >
      {estPvDefinitif(action.error) && (
        <Banner tone="info" icon="forum">
          {t('e30.detail.versRequetes')}
        </Banner>
      )}
      {d && (
        <>
          <div className={classes.entete}>
            <StatusBadge tone={TONS_STATUT[d.statut]}>{t(`demandesCorrection.statuts.${d.statut}`)}</StatusBadge>
            <span>{t(`demandesCorrection.objets.${d.objet}`)}</span>
            {d.recalculRequis && <StatusBadge tone="warning">{t('e30.liste.recalcul')}</StatusBadge>}
          </div>
          {d.recalculRequis && <Banner tone="warning">{t('demandesCorrection.recalculRequis')}</Banner>}
          {(d.objet === 'MAQUETTE' || d.objet === 'ETABLISSEMENT') && d.actions.traiter && (
            <Banner tone="info" icon="info">
              {t('e30.detail.corrigerAilleurs')}{' '}
              <Link to={d.objet === 'MAQUETTE' ? '/parametrage/maquette' : '/parametrage/etablissement'}>
                {t(`e30.detail.ouvrir.${d.objet}`)}
              </Link>
            </Banner>
          )}
          <dl className={classes.grille}>
            <dt>{t('e30.detail.cible')}</dt>
            <dd>{texteCible(d, t)}</dd>
            <dt>{t('e30.detail.avant')}</dt>
            <dd>{texteValeurs(d.valeurActuelle, t)}</dd>
            <dt>{t('e30.detail.apres')}</dt>
            <dd className={classes.apres}>{texteValeurs(d.valeurProposee, t)}</dd>
            <dt>{t('e30.detail.motif')}</dt>
            <dd>{d.motif}</dd>
            {d.pieceReference && (
              <>
                <dt>{t('e30.detail.piece')}</dt>
                <dd>{d.pieceReference}</dd>
              </>
            )}
            <dt>{t('e30.detail.demande')}</dt>
            <dd>{t('e30.detail.parLe', { nom: d.demandePar ?? '—', date: formatDateTime(d.demandeLe) })}</dd>
            {d.traiteLe && (
              <>
                <dt>{t('e30.detail.decision')}</dt>
                <dd>
                  {t('e30.detail.parLe', { nom: d.traitePar ?? '—', date: formatDateTime(d.traiteLe) })}
                  {d.motifDecision && <em className={classes.motifDecision}>{d.motifDecision}</em>}
                </dd>
              </>
            )}
          </dl>
          {actionsPossibles.length > 0 && (
            <ChampMotif
              label={t('e30.detail.commentaire')}
              description={t('e30.detail.commentaireAide')}
              withAsterisk={false}
              value={commentaire}
              onChange={(e) => setCommentaire(e.currentTarget.value)}
              error={
                (refus && !isMotifValid(commentaire)) || !commentaireValide ? t('erreurs.champ.motifCourt') : undefined
              }
            />
          )}
        </>
      )}
    </FenetreDetail>
  );
}
