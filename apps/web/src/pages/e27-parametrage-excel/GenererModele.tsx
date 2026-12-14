import { FeuilleParametrageSchema, type FeuilleParametrage } from '@fseg/contrats';
import { Button, Checkbox, Radio, Select } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { telechargerModeleParametrage } from '../../api/parametrage';
import { Icon } from '../../components/Icon';
import { notifyError } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { FONCTION_FEUILLE } from './analyse';
import classes from './e27.module.css';

const FEUILLES = FeuilleParametrageSchema.options;

/**
 * « Generate the template » (V50): year, empty or pre-filled content, sheets, language of the column labels, then
 * `GET /parametrage/modele`. A sheet whose screen function the account may not write is flagged: it will be ignored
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

  const telecharger = () => {
    setEnCours(true);
    telechargerModeleParametrage({
      anneeId: anneeId ?? undefined,
      contenu,
      feuilles,
      toutes: feuilles.length === FEUILLES.length,
      langue,
    })
      .catch(notifyError)
      .finally(() => setEnCours(false));
  };

  return (
    <section className={classes.carte} aria-labelledby="e27-generer">
      <div className={classes.carteEntete}>
        <h2 id="e27-generer">{t('e27.generer.titre')}</h2>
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
                <Radio value="VIDE" label={t('e27.generer.vide')} />
                <Radio value="ACTUEL" label={t('e27.generer.actuel')} />
              </div>
            </Radio.Group>
            <Radio.Group
              label={t('e27.generer.langue')}
              value={langue}
              onChange={(v) => setLangue(v === 'EN' ? 'EN' : 'FR')}
            >
              <div className={classes.radiosLigne}>
                <Radio value="FR" label="FR" />
                <Radio value="EN" label="EN" />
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
                  <Checkbox value={f} label={t(`e27.feuilles.${f}`)} />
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
    </section>
  );
}
