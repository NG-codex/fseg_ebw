import { FeuilleParametrageSchema, type FeuilleParametrage } from '@fseg/contrats';
import { Button, Checkbox, Radio, Select } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { telechargerModeleParametrage, useApercuModeleParametrage } from '../../api/parametrage';
import { Icon } from '../../components/Icon';
import { notifyError } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { FONCTION_FEUILLE } from './analyse';
import { ApercuClasseur } from './ApercuClasseur';
import classes from './e27.module.css';

const FEUILLES = FeuilleParametrageSchema.options;

/**
 * Step 1, « Download the Excel template » (V50): year, content (current settings or blank), language of the column
 * titles, parts to include, then a preview of the workbook (`GET /parametrage/modele/apercu`) and the download
 * (`GET /parametrage/modele`). A sheet whose screen function the account may not write is flagged: it will be ignored
 * when the workbook is loaded.
 */
export function GenererModele() {
  const { t, i18n } = useTranslation();
  const { can } = useDroits();
  const { annee, annees } = useAnnee();
  const [anneeId, setAnneeId] = useState<string | null>(annee?.id ?? null);
  const [contenu, setContenu] = useState<'VIDE' | 'ACTUEL'>('ACTUEL');
  const [langue, setLangue] = useState<'FR' | 'EN'>(i18n.language === 'en' ? 'EN' : 'FR');
  const [feuilles, setFeuilles] = useState<FeuilleParametrage[]>([...FEUILLES]);
  const [enCours, setEnCours] = useState(false);
  useEffect(() => {
    if (!anneeId && annee) setAnneeId(annee.id);
  }, [annee, anneeId]);

  const modele = {
    anneeId: anneeId ?? undefined,
    contenu,
    feuilles,
    toutes: feuilles.length === FEUILLES.length,
    langue,
  };
  const apercu = useApercuModeleParametrage(modele);
  const telecharger = () => {
    setEnCours(true);
    telechargerModeleParametrage(modele)
      .catch(notifyError)
      .finally(() => setEnCours(false));
  };

  return (
    <section className={classes.carte} aria-labelledby="e27-generer">
      <div className={classes.carteEntete}>
        <div>
          <h2 id="e27-generer">
            <span className={classes.numeroEtape}>1</span>
            {t('e27.generer.titre')}
          </h2>
          <p className={classes.aide}>{t('e27.generer.explication')}</p>
        </div>
        <span className={classes.aide}>{t('e27.generer.format')}</span>
      </div>
      <div className={classes.generer}>
        <div className={classes.options}>
          <div className={classes.optionsLigne}>
            <Select
              label={t('e27.generer.annee')}
              w={232}
              allowDeselect={false}
              data={annees.map((a) => ({ value: a.id, label: a.libelle }))}
              value={anneeId}
              onChange={setAnneeId}
              rightSection={<Icon name="expand_more" size={18} color="var(--fseg-ink-secondary)" />}
            />
            <Radio.Group
              label={t('e27.generer.contenu')}
              value={contenu}
              onChange={(v) => setContenu(v === 'VIDE' ? 'VIDE' : 'ACTUEL')}
            >
              <div className={classes.radios}>
                <Radio value="ACTUEL" label={t('e27.generer.actuel')} description={t('e27.generer.actuelAide')} />
                <Radio value="VIDE" label={t('e27.generer.vide')} description={t('e27.generer.videAide')} />
              </div>
            </Radio.Group>
            <Radio.Group
              label={t('e27.generer.langue')}
              value={langue}
              onChange={(v) => setLangue(v === 'EN' ? 'EN' : 'FR')}
            >
              <div className={classes.radiosLigne}>
                <Radio value="FR" label={t('e27.generer.francais')} />
                <Radio value="EN" label={t('e27.generer.anglais')} />
              </div>
            </Radio.Group>
          </div>
          <Checkbox.Group
            label={t('e27.generer.feuilles', { n: feuilles.length })}
            value={feuilles}
            onChange={(v) => setFeuilles(FEUILLES.filter((f) => v.includes(f)))}
          >
            <div className={classes.feuilles}>
              {FEUILLES.map((f) => (
                <span key={f} className={classes.feuille}>
                  <Checkbox value={f} label={t(`e27.feuilles.${f}`)} description={t(`e27.descriptions.${f}`)} />
                  {!can(FONCTION_FEUILLE[f], 'E') && (
                    <StatusBadge tone="neutral">{t('e27.generer.ignoree')}</StatusBadge>
                  )}
                </span>
              ))}
            </div>
          </Checkbox.Group>
          <div>
            <Button
              leftSection={<Icon name="download" size={18} />}
              disabled={feuilles.length === 0}
              loading={enCours}
              onClick={telecharger}
            >
              {t('e27.generer.telecharger')}
            </Button>
          </div>
        </div>
        <aside className={classes.legende} aria-label={t('e27.legende.titre')}>
          <span className={classes.legendeTitre}>{t('e27.legende.titre')}</span>
          <div className={classes.schema} aria-hidden="true">
            {['obligatoire', 'liste', 'calcule', 'obligatoire', 'liste', 'calcule'].map((c, i) => (
              <span key={i} className={classes.cellule} data-type={c} />
            ))}
          </div>
          <ul className={classes.legendeListe}>
            <li>
              <span className={classes.pastille} data-type="obligatoire" />
              {t('e27.legende.obligatoire')}
            </li>
            <li>
              <span className={classes.pastille} data-type="liste" />
              {t('e27.legende.liste')}
            </li>
            <li>
              <span className={classes.pastille} data-type="calcule" />
              {t('e27.legende.calcule')}
            </li>
          </ul>
          <p className={classes.aide}>{t('e27.legende.controle')}</p>
        </aside>
      </div>
      <section className={classes.apercu} aria-labelledby="e27-apercu">
        <div>
          <h3 id="e27-apercu">{t('e27.apercu.titre')}</h3>
          <p className={classes.aide}>{t('e27.apercu.explication')}</p>
        </div>
        <ApercuClasseur apercu={apercu.data} chargement={apercu.isFetching} erreur={apercu.error} />
      </section>
    </section>
  );
}
