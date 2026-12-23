import type { Session, SuiviSession } from '@fseg/contrats';
import { Button, Stack } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ModeCalculSession } from '../../components/ModeCalculSession';
import { useDroits } from '../../droits/useDroits';
import { FenetreModeCalcul } from './FenetreModeCalcul';

type Props = { session: Session | undefined; suivi: SuiviSession | undefined };

/**
 * Calculation mode of the session (É-13, RG-65): shown with its example; the examinations officer (F-76 E) changes it
 * on a normal session, with a motif, until publication (action allowed by the state table of the server).
 */
export function BlocModeCalcul({ session, suivi }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const [ouvert, setOuvert] = useState(false);
  if (!session) return null;
  const peutChanger =
    can('F-76', 'E') && session.type === 'NORMALE' && session.actionsPermises.includes('CHANGER_MODE_CALCUL');
  return (
    <Stack gap="xs">
      <ModeCalculSession mode={session.modeCalcul} rattrapage={session.type === 'RATTRAPAGE'} />
      {peutChanger && (
        <>
          <Button variant="default" onClick={() => setOuvert(true)} style={{ alignSelf: 'flex-start' }}>
            {t('e13.modeCalcul.changer')}
          </Button>
          <FenetreModeCalcul
            opened={ouvert}
            onClose={() => setOuvert(false)}
            session={session}
            calculee={!!suivi?.calcul}
          />
        </>
      )}
    </Stack>
  );
}
