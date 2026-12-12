import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FicheEtudiant } from '../../api/etudiants';
import { Icon } from '../../components/Icon';
import { SiDroit } from '../../droits/SiDroit';
import { ChampLecture } from './ChampLecture';
import classes from './e06.module.css';
import { FormulaireCoordonnees } from './FormulaireCoordonnees';
import { PanneauOnglet } from './PanneauOnglet';

/** Contact details tab (V49): the only data of the record edited here (F-08), recorded in the audit log. */
export function OngletCoordonnees({ etudiant, onReload }: { etudiant: FicheEtudiant; onReload: () => void }) {
  const { t } = useTranslation();
  const [edition, setEdition] = useState(false);
  return (
    <PanneauOnglet
      titre={t('e06.coordonnees.titre')}
      aide={t('e06.coordonnees.aide')}
      action={
        <SiDroit fonction="F-08" niveau="E">
          <Button variant="default" leftSection={<Icon name="edit" size={18} />} onClick={() => setEdition(true)}>
            {t('e06.coordonnees.modifier')}
          </Button>
        </SiDroit>
      }
    >
      <div className={classes.grille2}>
        <ChampLecture label={t('e06.champs.telephone')} value={etudiant.coordonnees.telephone} />
        <ChampLecture label={t('e06.champs.email')} value={etudiant.coordonnees.email} />
        <ChampLecture label={t('e06.champs.adresse')} value={etudiant.coordonnees.adresse} />
        <ChampLecture label={t('e06.champs.personneAPrevenir')} value={etudiant.coordonnees.personneAPrevenir} />
        <ChampLecture
          label={t('e06.champs.telephonePersonneAPrevenir')}
          value={etudiant.coordonnees.telephonePrevenir}
        />
      </div>
      {edition && <FormulaireCoordonnees etudiant={etudiant} onClose={() => setEdition(false)} onReload={onReload} />}
    </PanneauOnglet>
  );
}
