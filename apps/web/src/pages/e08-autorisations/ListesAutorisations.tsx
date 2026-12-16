import type { Autorisations, LigneAutorisation } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/EmptyState';
import classes from './PageAutorisations.module.css';
import { TableAutorisations } from './TableAutorisations';

export type OngletAutorisations = 'autorises' | 'non-autorises';

type Props = {
  liste: Autorisations;
  onglet: OngletAutorisations;
  onOnglet: (onglet: OngletAutorisations) => void;
  onOpen: (ligne: LigneAutorisation) => void;
};

/** Tabs "Autorisés (n)" and "Non autorisés (n)" (mockup V22), inside the list card under the filters. */
export function ListesAutorisations({ liste, onglet, onOnglet, onOpen }: Props) {
  const { t } = useTranslation();
  const autorises = liste.elements.filter((l) => l.autorise);
  const nonAutorises = liste.elements.filter((l) => !l.autorise);
  const lignes = onglet === 'autorises' ? autorises : nonAutorises;
  const tabs: { id: OngletAutorisations; label: string }[] = [
    { id: 'autorises', label: t('e08.onglets.autorises', { count: autorises.length }) },
    { id: 'non-autorises', label: t('e08.onglets.nonAutorises', { count: nonAutorises.length }) },
  ];

  return (
    <>
      <div role="tablist" aria-label={t('e08.onglets.aria')} className={classes.tabs}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === onglet}
            className={`${classes.tab} ${tab.id === onglet ? classes.tabActive : ''}`}
            onClick={() => onOnglet(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {lignes.length ? (
          <TableAutorisations lignes={lignes} autorises={onglet === 'autorises'} onOpen={onOpen} />
        ) : (
          <EmptyState
            icon={onglet === 'autorises' ? 'person_off' : 'task_alt'}
            title={t(onglet === 'autorises' ? 'e08.vide.autorises' : 'e08.vide.nonAutorises')}
            text={t('e08.vide.texte')}
          />
        )}
      </div>
    </>
  );
}
