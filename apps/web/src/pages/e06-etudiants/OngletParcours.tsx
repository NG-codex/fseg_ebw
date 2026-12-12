import { Button } from '@mantine/core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAcquis } from '../../api/parcours';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { formatNote } from '../../i18n/formats';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';

/** Study record tab (F-60): credits acquired year by year; the detail and the programme are on É-22. */
export function OngletParcours({ etudiantId }: { etudiantId: string }) {
  const { t } = useTranslation();
  const { data = [], isLoading, error } = useAcquis(etudiantId);
  const annees = useMemo(() => {
    const parAnnee = new Map<string, { credits: number; matieres: number; ues: number; enAttente: number }>();
    for (const a of data) {
      if (a.annule) continue;
      const ligne = parAnnee.get(a.anneeLibelle) ?? { credits: 0, matieres: 0, ues: 0, enAttente: 0 };
      ligne.credits += Number(a.creditsAcquis ?? 0);
      if (a.niveau === 'UE') ligne.ues += 1;
      else ligne.matieres += 1;
      if (!a.valide) ligne.enAttente += 1;
      parAnnee.set(a.anneeLibelle, ligne);
    }
    return [...parAnnee].sort(([a], [b]) => b.localeCompare(a));
  }, [data]);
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
        <div className={classes.tableCadre}>
          <table className={classes.table}>
            <thead>
              <tr>
                <th scope="col">{t('e06.parcours.annee')}</th>
                <th scope="col" className={classes.droite}>
                  {t('e06.parcours.ues')}
                </th>
                <th scope="col" className={classes.droite}>
                  {t('e06.parcours.matieres')}
                </th>
                <th scope="col" className={classes.droite}>
                  {t('e06.parcours.credits')}
                </th>
                <th scope="col">{t('e06.parcours.validation')}</th>
              </tr>
            </thead>
            <tbody>
              {annees.map(([annee, l]) => (
                <tr key={annee}>
                  <td>{annee}</td>
                  <td className={classes.droite}>{l.ues}</td>
                  <td className={classes.droite}>{l.matieres}</td>
                  <td className={classes.droite}>{formatNote(String(l.credits))}</td>
                  <td className={classes.secondaire}>
                    {l.enAttente > 0 ? t('e06.parcours.enAttente', { count: l.enAttente }) : t('e06.parcours.valides')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PanneauOnglet>
  );
}
