import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { FicheEtudiant } from '../../api/etudiants';
import { Icon } from '../../components/Icon';
import { SiDroit } from '../../droits/SiDroit';
import { formatDate } from '../../i18n/formats';
import { ChampLecture } from './ChampLecture';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';

/**
 * Identity tab (V17), read only: identity fields change only through a validated correction (RG-35, É-24)
 * and the matricule never changes (invariant 13).
 */
export function OngletIdentite({ etudiant }: { etudiant: FicheEtudiant }) {
  const { t } = useTranslation();
  const id = etudiant.identite;
  const diplome = [id.natureBac, id.anneeBac, id.mentionBac].filter(Boolean).join(' · ');
  const source = t(`e06.identite.source.${etudiant.origine}`);
  return (
    <PanneauOnglet
      titre={t('e06.identite.titre')}
      aide={source}
      action={
        <SiDroit fonction="F-65" niveau="E">
          <Button
            component={Link}
            to={`/etudiants/corrections?nouveau=1&etudiant=${etudiant.id}`}
            variant="default"
            leftSection={<Icon name="edit_note" size={18} />}
          >
            {t('e06.identite.demanderCorrection')}
          </Button>
        </SiDroit>
      }
    >
      <div className={classes.grille}>
        <ChampLecture label={t('e06.champs.noms')} value={id.noms} />
        <ChampLecture label={t('e06.champs.prenoms')} value={id.prenoms} />
        <ChampLecture label={t('e06.champs.matricule')} value={etudiant.matricule} verrouille matricule />
        <ChampLecture
          label={t('e06.champs.dateNaissance')}
          value={t('e06.identite.dateAge', { date: formatDate(id.dateNaissance), count: id.age })}
        />
        <ChampLecture label={t('e06.champs.lieuNaissance')} value={id.lieuNaissance} />
        <ChampLecture label={t('e06.champs.sexe')} value={t(`e06.sexes.${id.sexe}`)} />
        <ChampLecture label={t('e06.champs.nationalite')} value={id.nationalite} />
        <ChampLecture label={t('e06.champs.region')} value={id.region} />
        <ChampLecture label={t('e06.champs.departement')} value={id.departement} />
        <ChampLecture label={t('e06.champs.telephone')} value={etudiant.coordonnees.telephone} />
        <ChampLecture label={t('e06.champs.email')} value={etudiant.coordonnees.email} />
        <ChampLecture label={t('e06.champs.diplome')} value={diplome} />
      </div>
      <p className={classes.note}>
        <Icon name="lock" size={16} />
        {t('e06.identite.matriculeImmuable')}
      </p>
    </PanneauOnglet>
  );
}
