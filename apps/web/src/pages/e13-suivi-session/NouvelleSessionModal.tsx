import type { ModeCalcul, Session } from '@fseg/contrats';
import { SegmentedControl, Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import { useDroits } from '../../droits/useDroits';
import { useNouvelleSession, type TypeSession } from './useNouvelleSession';

type Props = {
  opened: boolean;
  onClose: () => void;
  anneeId: string | undefined;
  sessions: Session[];
  onCreated: (session: Session) => void;
};

const SEMESTRES = ['1', '2'];
const MODES: ModeCalcul[] = ['PONDERE', 'SIMPLE'];

/** « Nouvelle session » (É-13, `md` modal): normal session (F-76 E) or resit from the normal session (F-32 V). */
export function NouvelleSessionModal({ opened, onClose, anneeId, sessions, onCreated }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const types: TypeSession[] = [
    ...(can('F-76', 'E') ? (['NORMALE'] as const) : []),
    ...(can('F-32', 'V') ? (['RATTRAPAGE'] as const) : []),
  ];
  const [type, setType] = useState<TypeSession>(types[0] ?? 'NORMALE');
  const [semestre, setSemestre] = useState<'1' | '2'>('1');
  const [modeCalcul, setModeCalcul] = useState<ModeCalcul>('PONDERE');
  const [tente, setTente] = useState(false);
  const creation = useNouvelleSession(anneeId, sessions);
  const erreur = creation.erreur(type, Number(semestre));

  useEffect(() => {
    if (opened) {
      setTente(false);
      creation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const soumettre = () => {
    setTente(true);
    if (erreur) return;
    creation
      .creer(type, semestre === '1' ? 1 : 2, modeCalcul)
      .then((session) => {
        notifySuccess(t('e13.nouvelleSession.creee'));
        onCreated(session);
      })
      .catch(() => undefined);
  };

  return (
    <FenetreFormulaire
      opened={opened}
      onClose={onClose}
      title={t('e13.nouvelleSession.titre')}
      size="md"
      onSubmit={soumettre}
      submitLabel={t('e13.nouvelleSession.creer')}
      submitting={creation.pending}
      error={creation.error}
    >
      <Stack gap={6}>
        <Text size="sm" fw={600} id="nouvelle-session-type">
          {t('e13.nouvelleSession.type')}
        </Text>
        <SegmentedControl
          aria-labelledby="nouvelle-session-type"
          value={type}
          onChange={(v) => setType(v as TypeSession)}
          data={types.map((v) => ({ value: v, label: t(`typesSession.${v}`) }))}
        />
      </Stack>
      <Stack gap={6}>
        <Text size="sm" fw={600} id="nouvelle-session-semestre">
          {t('e13.nouvelleSession.semestre')}
        </Text>
        <SegmentedControl
          aria-labelledby="nouvelle-session-semestre"
          value={semestre}
          onChange={(v) => setSemestre(v === '2' ? '2' : '1')}
          data={SEMESTRES.map((n) => ({ value: n, label: t('e13.nouvelleSession.semestreN', { n }) }))}
        />
        {tente && erreur && (
          <Text size="xs" c="var(--fseg-danger)" role="alert">
            {erreur}
          </Text>
        )}
      </Stack>
      {type === 'NORMALE' ? (
        <Stack gap={6}>
          <Text size="sm" fw={600} id="nouvelle-session-mode">
            {t('e13.nouvelleSession.modeCalcul')}
          </Text>
          <SegmentedControl
            aria-labelledby="nouvelle-session-mode"
            value={modeCalcul}
            onChange={(v) => setModeCalcul(v === 'SIMPLE' ? 'SIMPLE' : 'PONDERE')}
            data={MODES.map((v) => ({ value: v, label: t(`modesCalcul.${v}`) }))}
          />
          <Text size="sm" c="dimmed">
            {t(`modesCalcul.explication.${modeCalcul}`)} {t(`modesCalcul.exemple.${modeCalcul}`)}
          </Text>
        </Stack>
      ) : (
        <Text size="sm" c="dimmed">
          {t('e13.nouvelleSession.aideRattrapage')} {t('e13.nouvelleSession.aideModeRattrapage')}
        </Text>
      )}
    </FenetreFormulaire>
  );
}
