import { Anchor } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { FicheEtudiant } from '../../api/etudiants';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { SiDroit } from '../../droits/SiDroit';
import { formatDate } from '../../i18n/formats';
import classes from './e06.module.css';
import { TON_STATUT } from './libelles';
import { PanneauOnglet } from './PanneauOnglet';

/** Registrations by academic year, with the link to the study record and programme (É-22, F-58). */
export function OngletInscriptions({ etudiant }: { etudiant: FicheEtudiant }) {
  const { t } = useTranslation();
  const inscriptions = [...etudiant.inscriptions].sort((a, b) => b.annee.localeCompare(a.annee));
  return (
    <PanneauOnglet titre={t('e06.inscriptions.titre')}>
      {inscriptions.length === 0 ? (
        <EmptyState title={t('e06.inscriptions.vide')} />
      ) : (
        <div className={classes.tableCadre}>
          <table className={classes.table}>
            <thead>
              <tr>
                <th scope="col">{t('e06.inscriptions.annee')}</th>
                <th scope="col">{t('e06.inscriptions.formation')}</th>
                <th scope="col">{t('e06.inscriptions.regime')}</th>
                <th scope="col">{t('e06.inscriptions.date')}</th>
                <SiDroit fonction="F-58">
                  <th scope="col" />
                </SiDroit>
              </tr>
            </thead>
            <tbody>
              {inscriptions.map((i) => (
                <tr key={i.id}>
                  <td className={classes.court}>{i.annee}</td>
                  <td>{i.formation}</td>
                  <td>
                    <StatusBadge tone={TON_STATUT[i.statut] ?? 'neutral'}>{t(`e06.statuts.${i.statut}`)}</StatusBadge>
                  </td>
                  <td className={classes.court}>{formatDate(i.date)}</td>
                  <SiDroit fonction="F-58">
                    <td className={classes.droite}>
                      <Anchor
                        component={Link}
                        to={`/etudiants/${etudiant.id}/parcours?inscription=${i.id}`}
                        size="sm"
                        fw={600}
                      >
                        {t('e06.inscriptions.parcours')}
                      </Anchor>
                    </td>
                  </SiDroit>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PanneauOnglet>
  );
}
