import type { Formation } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { localized } from '../../i18n/formats';
import classes from './e03.module.css';

type Props = {
  /** Formations already sorted by `ordonnerFormations`. */
  formations: Formation[];
  selectionnee: string | undefined;
  onSelect: (id: string) => void;
  /** New formation (F-02 E), absent without the right. */
  onNouvelle?: () => void;
};

/** "Offre de formation" (V07): tree cycle → level → filière or speciality; a leaf is a formation of the year. */
export function ArbreFormations({ formations, selectionnee, onSelect, onNouvelle }: Props) {
  const { t } = useTranslation();
  const [replies, setReplies] = useState<string[]>([]);
  const basculer = (id: string) => setReplies((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
  const cycles = [...new Map(formations.map((f) => [f.cycle.code, f.cycle])).values()];

  return (
    <nav className={classes.arbre} aria-label={t('e03.arbre.titre')}>
      <h2 className={classes.arbreTitre}>{t('e03.arbre.titre')}</h2>
      {cycles.map((cycle, i) => {
        const duCycle = formations.filter((f) => f.cycle.code === cycle.code);
        const niveaux = [...new Map(duCycle.map((f) => [f.niveau.code, f.niveau])).values()];
        const idCycle = `cycle:${cycle.code}`;
        const ouvert = !replies.includes(idCycle);
        return (
          <Fragment key={cycle.code}>
            {i > 0 && <hr className={classes.separateurCycle} />}
            <button type="button" className={classes.cycle} aria-expanded={ouvert} onClick={() => basculer(idCycle)}>
              <Icon name={ouvert ? 'expand_more' : 'chevron_right'} size={18} />
              {localized(cycle.libelle, cycle.libelleEn)}
            </button>
            {ouvert &&
              niveaux.map((niveau) => {
                const idNiveau = `niveau:${cycle.code}:${niveau.code}`;
                const niveauOuvert = !replies.includes(idNiveau);
                return (
                  <Fragment key={niveau.code}>
                    <button
                      type="button"
                      className={classes.niveau}
                      aria-expanded={niveauOuvert}
                      onClick={() => basculer(idNiveau)}
                    >
                      <Icon name={niveauOuvert ? 'expand_more' : 'chevron_right'} size={16} />
                      {localized(niveau.libelle, niveau.libelleEn)}
                    </button>
                    {niveauOuvert && (
                      <div className={classes.feuilles}>
                        {duCycle
                          .filter((f) => f.niveau.code === niveau.code)
                          .map((f) => {
                            const branche = f.specialite ?? f.filiere;
                            return (
                              <button
                                key={f.id}
                                type="button"
                                className={f.id === selectionnee ? classes.feuilleActive : classes.feuille}
                                aria-current={f.id === selectionnee ? 'true' : undefined}
                                onClick={() => onSelect(f.id)}
                              >
                                {localized(branche.libelle, branche.libelleEn)}{' '}
                                <span className={`fseg-code ${classes.codeBranche}`}>{branche.code}</span>
                              </button>
                            );
                          })}
                      </div>
                    )}
                  </Fragment>
                );
              })}
          </Fragment>
        );
      })}
      {onNouvelle && (
        <Button
          variant="subtle"
          size="xs"
          mt={8}
          leftSection={<Icon name="add" size={16} />}
          onClick={onNouvelle}
          style={{ alignSelf: 'flex-start' }}
        >
          {t('e03.formation.nouvelle')}
        </Button>
      )}
    </nav>
  );
}
