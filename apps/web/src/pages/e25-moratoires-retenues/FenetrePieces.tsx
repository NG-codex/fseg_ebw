import { Button, Group, Stack, Switch, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/client';
import { useEnregistrerPiece, usePiecesMoratoire } from '../../api/inscriptions';
import { Banner } from '../../components/Banner';
import { FenetreDetail } from '../../components/FenetreDetail';
import { useDroits } from '../../droits/useDroits';
import classes from './E25.module.css';

/**
 * Documents of the moratorium file (RG-61, F-80): the fixed list the registry ticks on each request. A document is
 * never deleted: it is switched off. Read-only without F-80 E.
 */
export function FenetrePieces({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const modifiable = can('F-80', 'E');
  const pieces = usePiecesMoratoire();
  const enregistrer = useEnregistrerPiece();
  const [libelle, setLibelle] = useState('');
  const [libelleEn, setLibelleEn] = useState('');
  const lignes = pieces.data ?? [];

  const ajouter = () =>
    enregistrer.mutate(
      { body: { libelle, libelleEn: libelleEn.trim() || null, ordre: lignes.length, active: true } },
      {
        onSuccess: () => {
          setLibelle('');
          setLibelleEn('');
        },
      },
    );

  return (
    <FenetreDetail
      opened
      onClose={onClose}
      size="md"
      title={t('e25.pieces.titre')}
      actions={
        <Button variant="default" onClick={onClose}>
          {t('commun.actions.fermer')}
        </Button>
      }
    >
      <Stack gap="sm">
        <span className={classes.secondary}>{t('e25.pieces.aide')}</span>
        {enregistrer.error && <Banner tone="danger">{errorMessage(enregistrer.error)}</Banner>}
        {lignes.length === 0 && <span>{t('e25.pieces.aucune')}</span>}
        {lignes.map((p) => (
          <Switch
            key={p.id}
            label={p.libelleEn ? `${p.libelle} · ${p.libelleEn}` : p.libelle}
            checked={p.active}
            disabled={!modifiable || enregistrer.isPending}
            onChange={(e) =>
              enregistrer.mutate({
                id: p.id,
                body: {
                  libelle: p.libelle,
                  libelleEn: p.libelleEn,
                  ordre: p.ordre,
                  active: e.currentTarget.checked,
                  version: p.version,
                },
              })
            }
          />
        ))}
        {modifiable && (
          <Group align="flex-end" wrap="nowrap">
            <TextInput
              label={t('e25.pieces.libelle')}
              value={libelle}
              onChange={(e) => setLibelle(e.currentTarget.value)}
              style={{ flex: 1 }}
            />
            <TextInput
              label={t('e25.pieces.libelleEn')}
              value={libelleEn}
              onChange={(e) => setLibelleEn(e.currentTarget.value)}
              style={{ flex: 1 }}
            />
            <Button onClick={ajouter} disabled={libelle.trim().length < 2} loading={enregistrer.isPending}>
              {t('e25.pieces.ajouter')}
            </Button>
          </Group>
        )}
      </Stack>
    </FenetreDetail>
  );
}
