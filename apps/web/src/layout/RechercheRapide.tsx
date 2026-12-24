import { Modal, VisuallyHidden } from '@mantine/core';
import { useDebouncedValue, useHotkeys } from '@mantine/hooks';
import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useEtudiants } from '../api/etudiants';
import { useMoi } from '../api/moi';
import { Icon } from '../components/Icon';
import { useAnnee } from '../context/annee';
import { useDroits } from '../droits/useDroits';
import { visibleMenu } from './menuFilter';
import classes from './RechercheRapide.module.css';
import { ecransTrouves } from './rechercheRapide';

type Resultat = { cle: string; icone: string; titre: string; detail?: string; code?: string; aller: string };

/** At most this many students are listed: the list of students (É-06) shows the rest. */
const MAX_ETUDIANTS = 6;

/**
 * Quick search (v3), opened by Ctrl K or the header button: screens of the menu the account may open and, with the
 * right to list students (F-09 L), students by name or matricule through the existing list route. Arrow keys
 * choose, Enter opens, Escape closes.
 */
export function RechercheRapide() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { droits, can } = useDroits();
  const { data: moi } = useMoi();
  const { annee } = useAnnee();
  const [ouverte, setOuverte] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [choix, setChoix] = useState(0);
  const [cherche] = useDebouncedValue(saisie.trim(), 250);
  const idListe = useId();
  useHotkeys([['mod+K', () => setOuverte(true)]], []);

  const voitEtudiants = can('F-09', 'L');
  const { data: page, isFetching } = useEtudiants(
    { q: cherche, annee: annee?.id, page: 1 },
    ouverte && voitEtudiants && cherche.length >= 2,
  );

  const ecrans = useMemo<Resultat[]>(
    () =>
      ecransTrouves(visibleMenu(droits, moi?.phaseLivree ?? 1), saisie, (e) => t(`menu.${e.key}`)).map((e) => ({
        cle: `ecran-${e.key}`,
        icone: e.icon ?? 'arrow_forward',
        titre: t(`menu.${e.key}`),
        aller: e.path,
      })),
    [droits, moi?.phaseLivree, saisie, t],
  );
  const etudiants: Resultat[] =
    voitEtudiants && cherche.length >= 2
      ? (page?.elements ?? []).slice(0, MAX_ETUDIANTS).map((e) => ({
          cle: `etudiant-${e.id}`,
          icone: 'person',
          titre: `${e.noms} ${e.prenoms}`,
          code: e.matricule,
          detail: e.inscription?.formation,
          aller: `/etudiants?detail=${e.id}`,
        }))
      : [];
  const groupes = [
    { titre: t('gabarit.recherche.etudiants'), resultats: etudiants },
    { titre: t('gabarit.recherche.ecrans'), resultats: ecrans },
  ].filter((g) => g.resultats.length > 0);
  const resultats = groupes.flatMap((g) => g.resultats);

  useEffect(() => setChoix(0), [saisie, etudiants.length]);

  const fermer = () => {
    setOuverte(false);
    setSaisie('');
  };
  const ouvrir = (r: Resultat | undefined) => {
    if (!r) return;
    fermer();
    navigate(r.aller);
  };
  const touche = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = resultats.length;
      if (n) setChoix((c) => (c + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      ouvrir(resultats[choix]);
    }
  };

  let rang = -1;
  return (
    <>
      <button type="button" className={classes.declencheur} onClick={() => setOuverte(true)}>
        <Icon name="search" size={18} />
        <span>{t('gabarit.recherche.bouton')}</span>
        <kbd>{t('gabarit.recherche.raccourci')}</kbd>
      </button>
      <Modal
        opened={ouverte}
        onClose={fermer}
        withCloseButton={false}
        centered={false}
        yOffset="12vh"
        size={640}
        padding={0}
        closeOnClickOutside
        title={<VisuallyHidden>{t('gabarit.recherche.titre')}</VisuallyHidden>}
        styles={{ header: { minHeight: 0, padding: 0 } }}
      >
        <div className={classes.champ}>
          <Icon name="search" size={22} color="var(--fseg-primary)" />
          <input
            data-autofocus
            value={saisie}
            onChange={(e) => setSaisie(e.currentTarget.value)}
            onKeyDown={touche}
            role="combobox"
            aria-expanded={resultats.length > 0}
            aria-controls={idListe}
            aria-activedescendant={resultats[choix] ? `${idListe}-${choix}` : undefined}
            aria-label={t(voitEtudiants ? 'gabarit.recherche.champEtudiants' : 'gabarit.recherche.champ')}
            placeholder={t(voitEtudiants ? 'gabarit.recherche.champEtudiants' : 'gabarit.recherche.champ')}
          />
          <kbd>{t('gabarit.recherche.echap')}</kbd>
        </div>
        <div className={classes.resultats} id={idListe} role="listbox" aria-label={t('gabarit.recherche.titre')}>
          {groupes.map((g) => (
            <div key={g.titre} role="group" aria-label={g.titre}>
              <p className={classes.groupe}>{g.titre}</p>
              {g.resultats.map((r) => {
                rang += 1;
                const i = rang;
                return (
                  <div
                    key={r.cle}
                    id={`${idListe}-${i}`}
                    role="option"
                    aria-selected={i === choix}
                    className={classes.option}
                    onMouseEnter={() => setChoix(i)}
                    onClick={() => ouvrir(r)}
                  >
                    <Icon name={r.icone} size={20} />
                    <span className={classes.titre}>{r.titre}</span>
                    <small>
                      {r.code && <span className="fseg-code">{r.code}</span>}
                      {r.code && r.detail && ', '}
                      {r.detail}
                    </small>
                  </div>
                );
              })}
            </div>
          ))}
          {saisie.trim() && resultats.length === 0 && !isFetching && (
            <p className={classes.vide}>{t('gabarit.recherche.aucun', { saisie: saisie.trim() })}</p>
          )}
          {!saisie.trim() && <p className={classes.vide}>{t('gabarit.recherche.aide')}</p>}
        </div>
        <div className={classes.pied}>
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> {t('gabarit.recherche.choisir')}
          </span>
          <span>
            <kbd>{t('gabarit.recherche.entree')}</kbd> {t('gabarit.recherche.ouvrir')}
          </span>
          <span>{t('gabarit.recherche.droits')}</span>
        </div>
      </Modal>
    </>
  );
}
