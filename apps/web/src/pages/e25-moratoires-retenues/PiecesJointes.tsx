import type { Moratoire } from '@fseg/contrats';
import { Button, FileButton } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/client';
import { urlPieceJointe, useDeposerPieceJointe } from '../../api/inscriptions';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { useDroits } from '../../droits/useDroits';
import { formatDate } from '../../i18n/formats';
import classes from './E25.module.css';

/** Upload size checked before sending (the server refuses a larger file anyway). */
const TAILLE_MAX = 10 * 1024 * 1024;

/**
 * Attached documents of a moratorium request (É-25): PDF or images of the paper file, added by the registry
 * (F-61 E) while the request is awaiting validation or active, opened by the Dean before deciding. Never deleted:
 * a wrong document is completed by a new one.
 */
export function PiecesJointes({ moratoire: m }: { moratoire: Moratoire }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const deposer = useDeposerPieceJointe();
  const [pieces, setPieces] = useState(m.piecesJointes);
  const [erreur, setErreur] = useState<string | null>(null);
  const ouverte = m.statut === 'EN_ATTENTE' || m.statut === 'ACTIF';

  const choisir = (fichier: File | null) => {
    if (!fichier) return;
    setErreur(null);
    if (fichier.size > TAILLE_MAX) return setErreur(t('e25.piecesJointes.tropVolumineux', { nom: fichier.name }));
    deposer.mutate(
      { id: m.id, fichier },
      {
        onSuccess: (maj) => setPieces(maj.piecesJointes),
        onError: (e) => setErreur(errorMessage(e)),
      },
    );
  };

  return (
    <div className={classes.wide}>
      <dt>{t('e25.piecesJointes.titre')}</dt>
      <dd>
        {pieces.length === 0 ? (
          t('e25.piecesJointes.aucune')
        ) : (
          <ul className={classes.pieces}>
            {pieces.map((p) => (
              <li key={p.id}>
                <a href={urlPieceJointe(m.id, p.id)} target="_blank" rel="noopener noreferrer">
                  {p.nomFichier}
                </a>{' '}
                <span className={classes.secondary}>
                  {t('e25.piecesJointes.deposee', { nom: p.deposePar ?? '', date: formatDate(p.deposeLe) })}
                </span>
              </li>
            ))}
          </ul>
        )}
        {erreur && <Banner tone="danger">{erreur}</Banner>}
        {can('F-61', 'E') && ouverte && (
          <FileButton onChange={choisir} accept="application/pdf,image/png,image/jpeg">
            {(props) => (
              <Button
                {...props}
                size="xs"
                variant="default"
                mt="xs"
                loading={deposer.isPending}
                leftSection={<Icon name="upload" size={16} />}
              >
                {t('e25.piecesJointes.ajouter')}
              </Button>
            )}
          </FileButton>
        )}
      </dd>
    </div>
  );
}
