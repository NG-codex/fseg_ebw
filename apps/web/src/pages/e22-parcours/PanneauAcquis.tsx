import type { Acquis } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FicheEtudiant } from '../../api/etudiants';
import { useAcquis, useAnnulerAcquis, useValiderAcquis } from '../../api/parcours';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { notifyError, notifySuccess } from '../../components/notifications';
import { SiDroit } from '../../droits/SiDroit';
import classes from './e22.module.css';
import { ElementAcquis } from './ElementAcquis';
import { FormulaireAcquis } from './FormulaireAcquis';
import { acquisParAnnee, formatCredits as credits } from './programme';

type Props = {
  etudiantId: string;
  /** Registration of the year shown: the first point of the thread, in gold. */
  enCours?: FicheEtudiant['inscriptions'][number];
};

/**
 * Acquired panel (V26, v3): a thread of the years, the year shown first in gold, then the earlier years with their
 * credits by UE; never deleted, a cancellation keeps the element (RG-20, RG-26).
 */
export function PanneauAcquis({ etudiantId, enCours }: Props) {
  const { t } = useTranslation();
  const { data = [], isLoading, error } = useAcquis(etudiantId);
  const valider = useValiderAcquis();
  const annuler = useAnnulerAcquis();
  const [saisie, setSaisie] = useState(false);
  const [aAnnuler, setAAnnuler] = useState<Acquis | null>(null);
  const { annees, credits: total } = useMemo(() => acquisParAnnee(data), [data]);

  const onValider = (a: Acquis) =>
    valider.mutate(a.id, {
      onSuccess: () => notifySuccess(t('e22.acquis.valideSucces', { code: a.code })),
      onError: notifyError,
    });
  const element = (a: Acquis, avecLibelle = true) => (
    <ElementAcquis
      key={a.id}
      acquis={a}
      avecLibelle={avecLibelle}
      onValider={onValider}
      onAnnuler={setAAnnuler}
      enCours={valider.isPending && valider.variables === a.id}
    />
  );

  return (
    <section className={classes.panneau} aria-labelledby="e22-acquis">
      <div className={classes.panneauTete}>
        <h2 id="e22-acquis" className={classes.panneauTitre}>
          {t('e22.acquis.titre')}
        </h2>
        <span className={classes.panneauInfo}>
          {t('e22.acquis.creditsValides', { n: credits(total) })}
          <SiDroit fonction="F-59" niveau="E">
            <Button
              size="compact-xs"
              variant="default"
              leftSection={<Icon name="add" size={14} />}
              onClick={() => setSaisie(true)}
            >
              {t('e22.acquis.saisirCourt')}
            </Button>
          </SiDroit>
        </span>
      </div>
      <div className={classes.acquis}>
        <ModalError error={error} />
        {isLoading && <Loading />}
        {(enCours || annees.length > 0) && (
          <ol className={classes.frise} aria-label={t('e22.acquis.frise')}>
            {enCours && (
              <li className={classes.friseEnCours}>
                <div className={classes.annee}>
                  <h3 className={classes.anneeTitre}>{enCours.annee}</h3>
                  <span className={classes.anneeCredits}>{t('e06.parcours.enCours')}</span>
                </div>
                <span className={classes.friseFormation}>
                  {enCours.formation}
                  <span className={classes.friseStatut}>{t(`e06.statuts.${enCours.statut}`)}</span>
                </span>
              </li>
            )}
            {annees.map((annee) => (
              <li key={annee.annee}>
                <div className={classes.annee}>
                  <h3 className={classes.anneeTitre}>{annee.annee}</h3>
                  <span className={classes.anneeCredits}>
                    {t('e22.acquis.creditsAnnee', { n: credits(annee.credits) })}
                  </span>
                </div>
                {annee.groupes.map((ue) => (
                  <div key={ue.code} className={classes.ue}>
                    <div className={classes.ueTete}>
                      <span>
                        {!ue.code
                          ? t('e22.acquis.matieres')
                          : ue.intitule
                            ? t('e22.acquis.ue', { code: ue.code, intitule: ue.intitule })
                            : t('e22.acquis.ueCode', { code: ue.code })}
                      </span>
                      <span className={classes.ueCredits}>{t('e22.acquis.credits', { n: credits(ue.credits) })}</span>
                    </div>
                    {ue.ue && element(ue.ue, false)}
                    {ue.matieres.map((m) => element(m))}
                  </div>
                ))}
              </li>
            ))}
          </ol>
        )}
        {!isLoading && annees.length === 0 && <p className={classes.vide}>{t('e22.acquis.vide')}</p>}
      </div>
      <FormulaireAcquis etudiantId={etudiantId} opened={saisie} onClose={() => setSaisie(false)} />
      <ConfirmationSensible
        opened={!!aAnnuler}
        onClose={() => setAAnnuler(null)}
        title={t('e22.acquis.annulerTitre', { code: aAnnuler?.code ?? '' })}
        consequences={t('e22.acquis.annulerConsequences')}
        confirmLabel={t('e22.acquis.annuler')}
        requireMotif
        submitting={annuler.isPending}
        error={annuler.error}
        onConfirm={(motif) =>
          aAnnuler &&
          annuler.mutate(
            { acquisId: aAnnuler.id, motif },
            {
              onSuccess: () => {
                notifySuccess(t('e22.acquis.annuleSucces', { code: aAnnuler.code }));
                setAAnnuler(null);
              },
            },
          )
        }
      />
    </section>
  );
}
