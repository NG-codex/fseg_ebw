import { Button, Group } from '@mantine/core';
import { useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom';
import { ModalFrame } from './ModalFrame';
import { estSessionExpiree, useSaisieEnCours } from './saisieEnCours';

type Props = {
  /** Something typed is not saved yet: leaving the page or closing the tab asks first. */
  actif: boolean;
  /** Cells holding a value that cannot be saved (out of range, wrong format). */
  invalides?: number;
  /** Saves what can be saved; resolves to false when the save failed (the user stays). */
  enregistrer?: () => Promise<boolean>;
  /** Called just before leaving without saving (the screen drops its pending input). */
  abandonner?: () => void;
};

/**
 * Leave guard of an entry screen: while input is unsaved, moving to another page (menu, link, context change in
 * the address) opens a dialog (save and go on, leave without saving, or stay) and closing or reloading the tab
 * shows the browser's warning. The redirection to sign-in after an expired session is never held: nothing could
 * be saved anyway, and the user is told the input was lost. Rendered only under the application's data router
 * (none in some unit tests).
 */
export function GardeSortie(props: Props) {
  const routeur = useContext(UNSAFE_DataRouterContext);
  useSaisieEnCours(props.actif);
  useEffect(() => {
    if (!props.actif) return;
    const avertir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avertir);
    return () => window.removeEventListener('beforeunload', avertir);
  }, [props.actif]);
  return routeur ? <BlocageNavigation {...props} /> : null;
}

function BlocageNavigation({ actif, invalides = 0, enregistrer, abandonner }: Props) {
  const { t } = useTranslation();
  const [enCours, setEnCours] = useState(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      actif &&
      !estSessionExpiree(nextLocation.state) &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
  );
  const bloque = blocker.state === 'blocked';

  const enregistrerPuisContinuer = async () => {
    if (!enregistrer) return;
    setEnCours(true);
    const ok = await enregistrer();
    setEnCours(false);
    if (ok) blocker.proceed?.();
    else blocker.reset?.();
  };

  return (
    <ModalFrame
      opened={bloque}
      onClose={() => blocker.reset?.()}
      title={t('commun.sortie.titre')}
      size="sm"
      footer={
        <Group gap="sm" justify="flex-end" wrap="wrap">
          <Button variant="default" onClick={() => blocker.reset?.()} disabled={enCours}>
            {t('commun.sortie.rester')}
          </Button>
          <Button
            variant="default"
            color="red"
            onClick={() => {
              abandonner?.();
              blocker.proceed?.();
            }}
            disabled={enCours}
          >
            {t('commun.sortie.quitter')}
          </Button>
          {enregistrer && (
            <Button onClick={() => void enregistrerPuisContinuer()} loading={enCours}>
              {t('commun.sortie.enregistrer')}
            </Button>
          )}
        </Group>
      }
    >
      <p style={{ margin: 0 }}>{t('commun.sortie.texte')}</p>
      {invalides > 0 && (
        <p style={{ margin: '8px 0 0', color: 'var(--fseg-danger)' }}>
          {t('commun.sortie.invalides', { count: invalides })}
        </p>
      )}
    </ModalFrame>
  );
}
