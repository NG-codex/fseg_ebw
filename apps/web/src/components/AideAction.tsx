import { Popover, VisuallyHidden, type PopoverProps } from '@mantine/core';
import { Fragment, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import classes from './AideAction.module.css';
import { Icon } from './Icon';

/** Optional parts of a help bubble, in reading order, after `quoi` (what the action is for). */
const RUBRIQUES = ['avant', 'effet', 'qui', 'ensuite'] as const;

type Props = {
  /**
   * Base key of the texts in the catalogue: `${cle}.quoi` (what the action is for, required), then, each when
   * present, `.avant` (conditions or earlier steps), `.effet` (what it changes), `.qui` (who else acts, and their
   * role), `.ensuite` (next step). Without `${cle}.quoi`, nothing is shown.
   */
  cle: string;
  /** Label of the action (the text of its button): title of the bubble, and accessible name "Help: <label>". */
  libelle: string;
  /** Side of the button where the bubble opens. */
  position?: PopoverProps['position'];
};

/**
 * Contextual help of an action: a small "?" next to its button (button group, page header, modal footer). A click,
 * Enter or Space opens a short bubble; Escape, a click elsewhere or the "?" again closes it (Escape does not close
 * the modal around it). The bubble floats over the page: nothing moves. Its text is also announced to screen
 * readers, the focus staying on the "?".
 */
export function AideAction({ cle, libelle, position = 'bottom' }: Props) {
  const { t, i18n } = useTranslation();
  const [ouverte, setOuverte] = useState(false);
  if (!i18n.exists(`${cle}.quoi`)) return null;
  const rubriques = RUBRIQUES.filter((r) => i18n.exists(`${cle}.${r}`));
  const fermerParEchap = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'Escape' || !ouverte) return;
    e.preventDefault();
    setOuverte(false);
  };
  return (
    <>
      <Popover
        opened={ouverte}
        onChange={setOuverte}
        position={position}
        width={340}
        withArrow
        shadow="md"
        radius={12}
        offset={6}
        // The bubble is only visual: its text is read from the live region below, the focus staying on the "?".
        withRoles={false}
      >
        <Popover.Target>
          <button
            type="button"
            className={classes.bouton}
            aria-label={t('commun.aide.libelle', { action: libelle })}
            aria-expanded={ouverte}
            onClick={() => setOuverte((o) => !o)}
            onKeyDown={fermerParEchap}
            // Escape closes the bubble only, not the modal it sits in (Mantine reads this attribute).
            data-mantine-stop-propagation={ouverte || undefined}
          >
            <Icon name="help" size={20} />
          </button>
        </Popover.Target>
        <Popover.Dropdown className={classes.bulle} aria-hidden="true">
          <p className={classes.titre}>{libelle}</p>
          <p className={classes.texte}>{t(`${cle}.quoi`)}</p>
          {rubriques.map((r) => (
            <div key={r}>
              <p className={classes.rubrique}>{t(`commun.aide.${r}`)}</p>
              <p className={classes.texte}>{t(`${cle}.${r}`)}</p>
            </div>
          ))}
        </Popover.Dropdown>
      </Popover>
      <VisuallyHidden role="status">
        {ouverte &&
          [t(`${cle}.quoi`), ...rubriques.flatMap((r) => [t(`commun.aide.${r}`), t(`${cle}.${r}`)])].map((texte, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              {texte}
            </Fragment>
          ))}
      </VisuallyHidden>
    </>
  );
}
