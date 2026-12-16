import { ActionIcon, Button, Group, Stack, TextInput, Tooltip } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import classes from './Etablissement.module.css';

type Props = {
  fr: string[];
  en: string[];
  max: number;
  min: number;
  lectureSeule: boolean;
  langueSaisie: 'fr' | 'en';
  onLigne: (index: number, langue: 'fr' | 'en', valeur: string) => void;
  onAjouter: () => void;
  onRetirer: (index: number) => void;
  onDeplacer: (index: number, sens: -1 | 1) => void;
  erreur?: string;
};

/**
 * Lines typed in one language with their translation opposite (header lines 1 to 8, common footer 0 to 3), order
 * and removal (V04). The translation is typed by hand in version 1.0 (RG-41 in version 1.1).
 */
export function LignesTraduites(p: Props) {
  const { t } = useTranslation();
  return (
    <Stack gap="xs">
      <div className={classes.lignes} data-lecture={p.lectureSeule || undefined}>
        <div className={classes.lignesEntete}>
          <span>{t(p.langueSaisie === 'fr' ? 'e21.lignes.saisiFr' : 'e21.lignes.traductionFr')}</span>
          <span>{t(p.langueSaisie === 'en' ? 'e21.lignes.saisiEn' : 'e21.lignes.traductionEn')}</span>
          {!p.lectureSeule && <span />}
        </div>
        {p.fr.length === 0 && <p className={classes.lignesVide}>{t('e21.lignes.aucune')}</p>}
        {p.fr.map((ligne, i) => (
          <div key={i} className={classes.ligne}>
            <TextInput
              aria-label={t('e21.lignes.ligneFr', { numero: i + 1 })}
              readOnly={p.lectureSeule}
              value={ligne}
              onChange={(e) => p.onLigne(i, 'fr', e.currentTarget.value)}
            />
            <TextInput
              aria-label={t('e21.lignes.ligneEn', { numero: i + 1 })}
              readOnly={p.lectureSeule}
              value={p.en[i] ?? ''}
              onChange={(e) => p.onLigne(i, 'en', e.currentTarget.value)}
            />
            {!p.lectureSeule && (
              <Group gap={4} wrap="nowrap">
                <Tooltip label={t('e21.lignes.monter')}>
                  <ActionIcon
                    variant="default"
                    disabled={i === 0}
                    onClick={() => p.onDeplacer(i, -1)}
                    aria-label={t('e21.lignes.monter')}
                  >
                    <Icon name="arrow_upward" size={16} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label={t('e21.lignes.descendre')}>
                  <ActionIcon
                    variant="default"
                    disabled={i === p.fr.length - 1}
                    onClick={() => p.onDeplacer(i, 1)}
                    aria-label={t('e21.lignes.descendre')}
                  >
                    <Icon name="arrow_downward" size={16} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label={t('e21.lignes.retirer')}>
                  <ActionIcon
                    variant="default"
                    color="brick"
                    disabled={p.fr.length <= p.min}
                    onClick={() => p.onRetirer(i)}
                    aria-label={t('e21.lignes.retirer')}
                  >
                    <Icon name="delete" size={16} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            )}
          </div>
        ))}
      </div>
      {p.erreur && <p className={classes.erreur}>{p.erreur}</p>}
      {!p.lectureSeule && (
        <Group justify="space-between">
          <span className={classes.aide}>{t('e21.lignes.compteur', { nombre: p.fr.length, max: p.max })}</span>
          <Button
            size="xs"
            variant="default"
            leftSection={<Icon name="add" size={16} />}
            disabled={p.fr.length >= p.max}
            onClick={p.onAjouter}
          >
            {t('e21.lignes.ajouter')}
          </Button>
        </Group>
      )}
    </Stack>
  );
}
