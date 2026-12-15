import { Button } from '@mantine/core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { FicheEtudiant } from '../../api/etudiants';
import { useAcquis } from '../../api/parcours';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { formatCredits } from '../e22-parcours/programme';
import classes from './e06.module.css';
import { anneesParcours } from './parcours';
import { PanneauOnglet } from './PanneauOnglet';

type Props = { etudiantId: string; inscriptions: FicheEtudiant['inscriptions'] };

/**
 * Study record tab (F-60), as the v3 thread: one point per year, oldest first, the year under way in gold; credits
 * earned each year. The detail of the credits and the programme are on É-22.
 */
export function OngletParcours({ etudiantId, inscriptions }: Props) {
  const { t } = useTranslation();
  const { data = [], isLoading, error } = useAcquis(etudiantId);
  const annees = useMemo(() => anneesParcours(data, inscriptions), [data, inscriptions]);
  return (
    <PanneauOnglet
      titre={t('e06.parcours.titre')}
      aide={t('e06.parcours.aide')}
      action={
        <Button
          component={Link}
          to={`/etudiants/${etudiantId}/parcours`}
          variant="default"
          leftSection={<Icon name="school" size={18} />}
        >
          {t('e06.parcours.ouvrir')}
        </Button>
      }
    >
      <ModalError error={error} />
      {isLoading ? (
        <Loading />
      ) : annees.length === 0 ? (
        <EmptyState title={t('e06.parcours.vide')} />
      ) : (
        <ol className={classes.parcours} aria-label={t('e06.parcours.frise')}>
          {annees.map((a) => (
            <li key={a.annee} className={a.enCours ? classes.parcoursEnCours : undefined}>
              <span className={classes.parcoursAn}>{a.annee}</span>
              <span className={classes.parcoursNiv}>
                {a.formation ?? t('e06.parcours.sansInscription')}
                {a.statut && <span className={classes.parcoursStatut}>{t(`e06.statuts.${a.statut}`)}</span>}
              </span>
              <span className={classes.parcoursDec}>
                {a.enCours
                  ? t('e06.parcours.enCours')
                  : a.elements === 0
                    ? t('e06.parcours.aucunAcquis')
                    : [
                        t('e06.parcours.creditsAnnee', { count: a.credits, n: formatCredits(a.credits) }),
                        a.enAttente > 0
                          ? t('e06.parcours.enAttente', { count: a.enAttente })
                          : t('e06.parcours.valides'),
                      ].join(' · ')}
              </span>
            </li>
          ))}
        </ol>
      )}
    </PanneauOnglet>
  );
}
