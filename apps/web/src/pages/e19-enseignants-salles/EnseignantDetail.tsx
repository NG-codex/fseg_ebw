import type { Enseignant } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useEnseignantDetail } from '../../api/enseignants';
import { EmptyState } from '../../components/EmptyState';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Loading } from '../../components/Loading';
import { StatusBadge } from '../../components/StatusBadge';
import { useAnnee } from '../../context/annee';
import { SiDroit } from '../../droits/SiDroit';
import { localized } from '../../i18n/formats';
import { enCours } from './affectationsParMatiere';
import classes from './e19.module.css';
import { heures, nomComplet } from './libelles';

type Props = { enseignant: Enseignant; opened: boolean; onClose: () => void; onModifier: () => void };

/**
 * Read-only teacher modal (mockup V10): contact, account, assignments of the year by matière (`GET /enseignants/{id}`).
 * Head counts and the print of the load wait for the backend (F-51).
 */
export function EnseignantDetail({ enseignant, opened, onClose, onModifier }: Props) {
  const { t } = useTranslation();
  const { annee, label } = useAnnee();
  const detail = useEnseignantDetail(enseignant.id, annee?.id, opened);
  const h = t('e19.unites.heure');
  const sousTitre = [enseignant.grade, enseignant.departement, enseignant.code].filter(Boolean).join(' · ');
  const lignes = (detail.data?.affectations ?? []).filter(enCours);
  const volume = detail.data?.volumeHoraire ?? enseignant.volumeHoraire;

  return (
    <FenetreDetail
      opened={opened}
      onClose={onClose}
      size="lg"
      title={
        <span className={classes.titreModal}>
          <span className={classes.titreLigne}>
            {nomComplet(enseignant)}
            <StatusBadge tone={enseignant.actif ? 'success' : 'danger'}>
              {t(enseignant.actif ? 'e19.enseignants.actif' : 'e19.enseignants.desactive')}
            </StatusBadge>
          </span>
          <span className={classes.sousTitre}>{sousTitre}</span>
        </span>
      }
      error={detail.error}
      actions={
        <>
          <Button variant="default" mr="auto" onClick={onClose}>
            {t('commun.actions.fermer')}
          </Button>
          <SiDroit fonction="F-49" niveau="E">
            <Button onClick={onModifier}>{t('commun.actions.modifier')}</Button>
          </SiDroit>
        </>
      }
    >
      <div className={classes.synthese}>
        <div>
          <div className={classes.syntheseLibelle}>{t('e19.champs.telephone')}</div>
          <div className={classes.syntheseValeur}>{enseignant.telephone ?? '—'}</div>
        </div>
        <div>
          <div className={classes.syntheseLibelle}>{t('e19.champs.courriel')}</div>
          <div className={classes.syntheseValeur}>{enseignant.courriel ?? '—'}</div>
        </div>
        <div>
          <div className={classes.syntheseLibelle}>{t('e19.champs.compte')}</div>
          <div className={enseignant.compte ? classes.valeurVerte : classes.syntheseValeur}>
            {enseignant.compte ? t('e19.detail.compteLie', { compte: enseignant.compte.identifiant }) : t('commun.non')}
          </div>
        </div>
        <div>
          <div className={classes.syntheseLibelle}>{t('e19.detail.volumeTotal')}</div>
          <div className={classes.valeurVerte}>{heures(volume, h)}</div>
        </div>
      </div>

      <div className={classes.sectionTitre}>
        <h3>{t('e19.detail.charge', { annee: label ?? '' })}</h3>
        {lignes.length > 0 && <span>{t('e19.detail.totalVolume', { volume: heures(volume, h) })}</span>}
      </div>
      {detail.isLoading ? (
        <Loading />
      ) : lignes.length === 0 ? (
        <EmptyState icon="school" title={t('e19.detail.aucuneCharge')} />
      ) : (
        <div className={classes.cadreTableau}>
          <table className={classes.tableau}>
            <thead>
              <tr>
                <th>{t('e19.detail.colonnes.matiere')}</th>
                <th>{t('e19.detail.colonnes.formation')}</th>
                <th>{t('e19.detail.colonnes.role')}</th>
                <th>{t('e19.detail.colonnes.groupe')}</th>
                <th className={classes.droite}>{t('e19.detail.colonnes.volume')}</th>
                <th>{t('e19.formulaire.colonnes.etat')}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((a) => (
                <tr key={a.id}>
                  <td className={classes.lienMatiere}>
                    {a.matiere.code} · {localized(a.matiere.intitule, a.matiere.intituleEn)}
                  </td>
                  <td>{a.formation.intitule}</td>
                  <td>
                    <span className={a.role === 'RESPONSABLE' ? classes.puceVerte : classes.puce}>
                      {t(`e19.rolesCourts.${a.role}`)}
                    </span>
                  </td>
                  <td>{a.groupeTd ?? '—'}</td>
                  <td className={classes.droite}>
                    <strong>{heures(a.volumeHoraire, h)}</strong>
                  </td>
                  <td>
                    <StatusBadge tone={a.statut === 'VALIDEE' ? 'success' : 'warning'}>
                      {t(`e19.statuts.${a.statut}`)}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </FenetreDetail>
  );
}
