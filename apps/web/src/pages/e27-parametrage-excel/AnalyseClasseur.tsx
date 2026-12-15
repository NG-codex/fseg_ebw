import type { FeuilleParametrage, LotImportVue, RapportFeuille } from '@fseg/contrats';
import { Button, Checkbox } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAbandonnerImport, useExecuterImport } from '../../api/imports';
import { telechargerRapportParametrage } from '../../api/parametrage';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { ModalError } from '../../components/ModalError';
import { notifyError, notifySuccess } from '../../components/notifications';
import { StatusBadge, type Tone } from '../../components/StatusBadge';
import { SiDroit } from '../../droits/SiDroit';
import { formatNumber } from '../../i18n/formats';
import { elementsAppliques, feuilleInitiale, FILTRES, lignesFiltrees, type FiltreLignes } from './analyse';
import classes from './e27.module.css';

type Props = { lot: LotImportVue; onNouveau: () => void };

const TONS: Record<RapportFeuille['lignes'][number]['statut'], Tone> = {
  CREATION: 'success',
  MODIFICATION: 'warning',
  DESACTIVATION: 'neutral',
  INCHANGEE: 'neutral',
  ERREUR: 'danger',
};

/**
 * Analysis of a loaded workbook (V51, steps 2 and 3): totals, one tab per sheet, lines filtered by result, old and
 * new values, errors with their column; validations that will be requested; report, abandon, « I have checked the
 * analysis » and « Apply » (only without error). Nothing is written before « Apply » (one transaction).
 */
export function AnalyseClasseur({ lot, onNouveau }: Props) {
  const { t } = useTranslation();
  const rapport = lot.parametrage;
  const executer = useExecuterImport(lot.id);
  const abandonner = useAbandonnerImport();
  const [ouverte, setOuverte] = useState<FeuilleParametrage | undefined>(() =>
    rapport ? feuilleInitiale(rapport.feuilles) : undefined,
  );
  const [filtre, setFiltre] = useState<FiltreLignes>('TOUTES');
  const [verifie, setVerifie] = useState(false);
  if (!rapport) return <EmptyState icon="table_view" title={t('e27.analyse.sansRapport')} />;

  const totaux = rapport.totaux;
  const feuille = rapport.feuilles.find((f) => f.feuille === ouverte);
  const lignes = feuille ? lignesFiltrees(feuille, filtre) : [];
  const applique = lot.statut === 'VALIDE';
  const abandonne = lot.statut === 'ABANDONNE';
  const n = (x: number) => formatNumber(x);
  const appliquer = () =>
    executer.mutate(undefined, {
      onSuccess: (fait) =>
        notifySuccess(t('e27.analyse.applique', { count: elementsAppliques(fait), n: n(elementsAppliques(fait)) })),
    });

  return (
    <>
      <section className={classes.synthese} aria-label={t('e27.analyse.synthese')}>
        <span className={classes.fichier}>
          <Icon name="table_view" size={20} color="var(--fseg-primary)" />
          {t('e27.analyse.fichier', {
            nom: lot.nomFichier,
            feuilles: n(totaux.feuilles),
            lignes: n(totaux.lignes),
            annee: rapport.annee.libelle,
          })}
        </span>
        <span className={classes.compteurs}>
          <StatusBadge tone="success">
            {t('e27.compteurs.creations', { count: totaux.creations, n: n(totaux.creations) })}
          </StatusBadge>
          <StatusBadge tone="warning">
            {t('e27.compteurs.modifications', { count: totaux.modifications, n: n(totaux.modifications) })}
          </StatusBadge>
          <StatusBadge tone="neutral">
            {t('e27.compteurs.desactivations', { count: totaux.desactivations, n: n(totaux.desactivations) })}
          </StatusBadge>
          <StatusBadge tone="neutral">
            {t('e27.compteurs.inchangees', { count: totaux.inchangees, n: n(totaux.inchangees) })}
          </StatusBadge>
          <StatusBadge tone={totaux.erreurs ? 'danger' : 'neutral'}>
            {t('e27.compteurs.erreurs', { count: totaux.erreurs, n: n(totaux.erreurs) })}
          </StatusBadge>
        </span>
      </section>

      {applique && (
        <Banner tone="success" title={t('e27.analyse.appliqueTitre')}>
          {t('e27.analyse.appliqueTexte', { count: elementsAppliques(lot), n: n(elementsAppliques(lot)) })}
        </Banner>
      )}
      {abandonne && <Banner tone="info">{t('e27.analyse.abandonne')}</Banner>}

      <nav className={classes.onglets} aria-label={t('e27.analyse.feuilles')}>
        {rapport.feuilles.map((f) => (
          <button
            key={f.feuille}
            type="button"
            className={classes.onglet}
            data-statut={f.statut}
            aria-current={f.feuille === ouverte ? 'page' : undefined}
            disabled={f.statut !== 'TRAITEE'}
            onClick={() => {
              setOuverte(f.feuille);
              setFiltre('TOUTES');
            }}
          >
            {f.statut === 'TRAITEE' ? (
              <>
                {f.nom}
                <ResumeFeuille feuille={f} />
              </>
            ) : (
              t(`e27.analyse.feuille${f.statut}`, { nom: f.nom })
            )}
          </button>
        ))}
      </nav>

      <div className={classes.analyse}>
        <section className={classes.carteTableau} aria-label={feuille?.nom}>
          <div className={classes.filtres} role="group" aria-label={t('e27.analyse.filtres')}>
            {FILTRES.map((f) => {
              const erreurs = f === 'ERREUR' ? (feuille?.compteurs.erreurs ?? 0) : 0;
              return (
                <button
                  key={f}
                  type="button"
                  className={classes.filtre}
                  data-erreur={f === 'ERREUR' && erreurs > 0 ? '' : undefined}
                  aria-pressed={filtre === f}
                  onClick={() => setFiltre(f)}
                >
                  {f === 'ERREUR' ? t('e27.filtres.ERREUR', { n: n(erreurs) }) : t(`e27.filtres.${f}`)}
                </button>
              );
            })}
          </div>
          {lignes.length === 0 ? (
            <EmptyState icon="filter_list" title={t('e27.analyse.aucuneLigne')} />
          ) : (
            <table className={classes.tableau}>
              <thead>
                <tr>
                  <th className={classes.colLigne}>{t('e27.colonnes.ligne')}</th>
                  <th>{t('e27.colonnes.element')}</th>
                  <th>{t('e27.colonnes.changements')}</th>
                  <th>{t('e27.colonnes.resultat')}</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.ligne} data-statut={l.statut}>
                    <td className={classes.colLigne}>{l.ligne}</td>
                    <td className={`fseg-code ${classes.cle}`}>{l.cle}</td>
                    <td>
                      {l.differences.length === 0 ? (
                        <span className={classes.tiret}>—</span>
                      ) : (
                        <ul className={classes.differences}>
                          {l.differences.map((d) => (
                            <li key={d.champ}>
                              <span className={classes.champ}>{d.champ}</span>{' '}
                              <span className={classes.ancienne}>{d.ancienne ?? '—'}</span>
                              {' → '}
                              <strong>{d.nouvelle ?? '—'}</strong>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td>
                      <StatusBadge tone={TONS[l.statut]}>{t(`e27.statuts.${l.statut}`)}</StatusBadge>
                      {l.erreurs.map((e, i) => (
                        <p key={i} className={classes.erreur}>
                          {e.colonne ? t('e27.analyse.colonne', { colonne: e.colonne, message: e.message }) : e.message}
                        </p>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <aside className={classes.validations} aria-labelledby="e27-validations">
          <h2 id="e27-validations">
            <Icon name="verified_user" size={18} color="var(--fseg-gold-accent)" />
            {t('e27.validations.titre')}
          </h2>
          {rapport.validationsDemandees.length === 0 ? (
            <p className={classes.aide}>{t('e27.validations.aucune')}</p>
          ) : (
            rapport.validationsDemandees.map((v) => (
              <div key={v} className={classes.validation}>
                <strong>{t(`e27.validations.${v}.objet`)}</strong>
                <span>{t(`e27.validations.${v}.par`)}</span>
              </div>
            ))
          )}
        </aside>
      </div>

      <section className={classes.barre} aria-label={t('e27.analyse.actions')}>
        <Button
          variant="default"
          leftSection={<Icon name="download" size={18} />}
          onClick={() => telechargerRapportParametrage(lot).catch(notifyError)}
        >
          {t('e27.analyse.rapport')}
        </Button>
        {lot.statut === 'ANALYSE' ? (
          <SiDroit fonction="F-71" niveau="E">
            <Button
              variant="outline"
              color="brick"
              loading={abandonner.isPending}
              onClick={() => abandonner.mutate(lot.id, { onSuccess: onNouveau })}
            >
              {t('e27.analyse.abandonner')}
            </Button>
            <span className={classes.espace} />
            <Checkbox
              label={t('e27.analyse.verifie')}
              checked={verifie}
              disabled={!rapport.applicable}
              onChange={(e) => setVerifie(e.currentTarget.checked)}
            />
            <div className={classes.appliquer}>
              <Button
                leftSection={<Icon name="task_alt" size={18} />}
                disabled={!rapport.applicable || !verifie}
                loading={executer.isPending}
                onClick={appliquer}
              >
                {t('e27.analyse.appliquer')}
              </Button>
              {!rapport.applicable && (
                <span className={classes.raison}>
                  {t('e27.analyse.corriger', { count: totaux.erreurs, n: n(totaux.erreurs) })}
                </span>
              )}
            </div>
          </SiDroit>
        ) : (
          <>
            <span className={classes.espace} />
            <SiDroit fonction="F-71" niveau="E">
              <Button leftSection={<Icon name="upload_file" size={18} />} onClick={onNouveau}>
                {t('e27.analyse.nouveau')}
              </Button>
            </SiDroit>
          </>
        )}
      </section>
      <ModalError error={executer.error ?? abandonner.error} />
    </>
  );
}

/** Badge of a sheet tab: its errors first, otherwise its modifications or creations. */
function ResumeFeuille({ feuille }: { feuille: RapportFeuille }) {
  const { t } = useTranslation();
  const c = feuille.compteurs;
  const [cle, nombre, ton]: [string, number, Tone] =
    c.erreurs > 0
      ? ['erreurs', c.erreurs, 'danger']
      : c.modifications > 0
        ? ['modifications', c.modifications, 'warning']
        : ['creations', c.creations, 'success'];
  if (nombre === 0) return null;
  return <StatusBadge tone={ton}>{t(`e27.compteurs.${cle}`, { count: nombre, n: formatNumber(nombre) })}</StatusBadge>;
}
