import type { Affectation } from '@fseg/contrats';
import { Button, Checkbox } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEcrituresAffectations } from '../../api/enseignants';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { EmptyState } from '../../components/EmptyState';
import { FenetreDetail } from '../../components/FenetreDetail';
import { notifySuccess } from '../../components/notifications';
import { formatDate, formatNumber } from '../../i18n/formats';
import classes from './e19.module.css';
import { heures, nomComplet } from './libelles';

type Props = { opened: boolean; onClose: () => void; affectations: Affectation[] };

/** Batch validation of proposed assignments (F-67 V): tick, then validate, or refuse with a motif (ConfirmationSensible). */
export function ValidationLot({ opened, onClose, affectations }: Props) {
  const { t } = useTranslation();
  const { valider } = useEcrituresAffectations();
  const [coches, setCoches] = useState<string[]>([]);
  const [refus, setRefus] = useState(false);
  useEffect(() => {
    if (opened) {
      setCoches(affectations.map((a) => a.id));
      valider.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const choisies = affectations.filter((a) => coches.includes(a.id)).map((a) => a.id);
  const decider = (decision: 'VALIDER' | 'REFUSER', motif?: string) =>
    valider.mutate(
      { ids: choisies, decision, motif },
      {
        onSuccess: () => {
          notifySuccess(
            t(decision === 'VALIDER' ? 'e19.validation.validees' : 'e19.validation.refusees', {
              count: choisies.length,
              n: formatNumber(choisies.length),
            }),
          );
          setRefus(false);
          onClose();
        },
      },
    );
  const tout = coches.length === affectations.length && affectations.length > 0;

  return (
    <>
      <FenetreDetail
        opened={opened && !refus}
        onClose={onClose}
        size="lg"
        title={t('e19.validation.titre')}
        error={valider.error}
        actions={
          <>
            <Button variant="default" mr="auto" onClick={onClose}>
              {t('commun.actions.fermer')}
            </Button>
            <Button variant="outline" color="brick" disabled={choisies.length === 0} onClick={() => setRefus(true)}>
              {t('e19.validation.refuser')}
            </Button>
            <Button disabled={choisies.length === 0} loading={valider.isPending} onClick={() => decider('VALIDER')}>
              {t('e19.validation.valider', { count: choisies.length, n: formatNumber(choisies.length) })}
            </Button>
          </>
        }
      >
        {affectations.length === 0 ? (
          <EmptyState icon="task_alt" title={t('e19.validation.aucune')} />
        ) : (
          <div className={classes.cadreTableau}>
            <table className={classes.tableau}>
              <thead>
                <tr>
                  <th>
                    <Checkbox
                      aria-label={t('e19.validation.toutCocher')}
                      checked={tout}
                      indeterminate={coches.length > 0 && !tout}
                      onChange={() => setCoches(tout ? [] : affectations.map((a) => a.id))}
                    />
                  </th>
                  <th>{t('e19.detail.colonnes.matiere')}</th>
                  <th>{t('e19.affectation.enseignant')}</th>
                  <th>{t('e19.detail.colonnes.role')}</th>
                  <th>{t('e19.formulaire.colonnes.groupe')}</th>
                  <th className={classes.droite}>{t('e19.formulaire.colonnes.volume')}</th>
                  <th>{t('e19.matiere.depuis')}</th>
                </tr>
              </thead>
              <tbody>
                {affectations.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Checkbox
                        aria-label={`${a.matiere.code} ${nomComplet(a.enseignant)}`}
                        checked={coches.includes(a.id)}
                        onChange={(e) => {
                          // Read the value now: the event is gone when the updater runs.
                          const coche = e.currentTarget.checked;
                          setCoches((c) =>
                            coche ? [...c.filter((x) => x !== a.id), a.id] : c.filter((x) => x !== a.id),
                          );
                        }}
                      />
                    </td>
                    <td>{a.matiere.code}</td>
                    <td>{nomComplet(a.enseignant)}</td>
                    <td>{t(`e19.roles.${a.role}`)}</td>
                    <td>{a.groupeTd ?? t('e19.affectation.cm')}</td>
                    <td className={classes.droite}>{heures(a.volumeHoraire, t('e19.unites.heure'))}</td>
                    <td>{formatDate(a.dateDebut)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </FenetreDetail>
      <ConfirmationSensible
        opened={opened && refus}
        onClose={() => setRefus(false)}
        title={t('e19.validation.refuserTitre', { count: choisies.length, n: formatNumber(choisies.length) })}
        consequences={t('e19.validation.refuserConsequences')}
        confirmLabel={t('e19.validation.refuser')}
        requireMotif
        submitting={valider.isPending}
        error={valider.error}
        onConfirm={(motif) => decider('REFUSER', motif)}
      />
    </>
  );
}
