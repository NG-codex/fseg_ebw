import { Button } from '@mantine/core';
import { useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useDeposerImport } from '../../api/imports';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { ModalError } from '../../components/ModalError';
import classes from './e27.module.css';
import { Etapes } from './Etapes';

/** Largest workbook accepted by `POST /imports` (fiche É-27, step « Upload »). */
const TAILLE_MAX = 10 * 1024 * 1024;

/**
 * « Load a filled template » (V50, step 1): drop or choose the workbook; `POST /imports` (type PARAMETRAGE) analyses
 * it without writing anything, then the analysis opens (`?lot=`).
 */
export function ChargerModele({ onLot }: { onLot: (id: string) => void }) {
  const { t } = useTranslation();
  const deposer = useDeposerImport();
  const [survol, setSurvol] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const choisir = (fichier: File | undefined) => {
    if (!fichier) return;
    setErreur(null);
    if (!/\.xlsx$/i.test(fichier.name)) return setErreur(t('e27.charger.format', { nom: fichier.name }));
    if (fichier.size > TAILLE_MAX) return setErreur(t('e27.charger.taille', { nom: fichier.name }));
    deposer.mutate({ type: 'PARAMETRAGE', fichier }, { onSuccess: (lot) => onLot(lot.id) });
  };
  const deposerFichier = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setSurvol(false);
    if (!deposer.isPending) choisir(e.dataTransfer.files[0]);
  };

  return (
    <section className={classes.carte} aria-labelledby="e27-charger">
      <div className={classes.carteEntete}>
        <h2 id="e27-charger">
          <span className={classes.numeroEtape}>2</span>
          {t('e27.charger.titre')}
        </h2>
        <Etapes etape={1} />
      </div>
      <label
        className={`${classes.zone} ${survol ? classes.zoneActive : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={deposerFichier}
      >
        <input
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={deposer.isPending}
          aria-label={t('e27.charger.choisir')}
          onChange={(e) => {
            choisir(e.currentTarget.files?.[0]);
            e.currentTarget.value = '';
          }}
        />
        <Icon name="upload_file" size={36} color="var(--fseg-primary)" />
        <span className={classes.zoneTitre}>{t('e27.charger.deposer')}</span>
        <span className={classes.zoneAide}>{t('e27.charger.aide')}</span>
        <Button
          component="span"
          variant="default"
          size="sm"
          mt={8}
          loading={deposer.isPending}
          leftSection={<Icon name="folder_open" size={18} />}
        >
          {t('e27.charger.choisir')}
        </Button>
      </label>
      {erreur && <Banner tone="danger">{erreur}</Banner>}
      <ModalError error={deposer.error} />
    </section>
  );
}
