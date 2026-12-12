import { AffectationClotureSchema, type Affectation, type Formation } from '@fseg/contrats';
import { Button, Group } from '@mantine/core';
import { DateInput, DatesProvider } from '@mantine/dates';
import 'dayjs/locale/fr';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEcrituresAffectations } from '../../api/enseignants';
import { ChampMotif } from '../../components/ChampMotif';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { EmptyState } from '../../components/EmptyState';
import { FenetreDetail } from '../../components/FenetreDetail';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { isMotifValid } from '../../components/motif';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { SiDroit } from '../../droits/SiDroit';
import { formatDate, localized } from '../../i18n/formats';
import type { LigneMatiere } from './affectationsParMatiere';
import classes from './e19.module.css';
import { formationLongue, heures, nomComplet } from './libelles';

type Props = {
  opened: boolean;
  onClose: () => void;
  ligne: LigneMatiere | null;
  formation: Formation;
  /** Opens the assignment form of the matière (after a replacement). */
  onAffecter: (matiereId: string) => void;
};

/**
 * Assignments in progress of one matière (modal `md`): replace (end date and motif, then a new assignment) or cancel
 * (motif). An assignment is never deleted (RG-40).
 */
export function MatiereAffectations({ opened, onClose, ligne, formation, onAffecter }: Props) {
  const { t, i18n } = useTranslation();
  const { cloturer, annuler } = useEcrituresAffectations();
  const [remplacee, setRemplacee] = useState<Affectation | null>(null);
  const [annulee, setAnnulee] = useState<Affectation | null>(null);
  const [dateFin, setDateFin] = useState<string | null>(null);
  const [motif, setMotif] = useState('');
  const [erreurs, setErreurs] = useState<{ dateFin?: string; motif?: string }>({});
  if (!ligne) return null;
  const liste = [ligne.responsable, ...ligne.autres].filter((a): a is Affectation => a !== null);
  const h = t('e19.unites.heure');

  const ouvrirRemplacement = (a: Affectation) => {
    setRemplacee(a);
    setDateFin(new Date().toISOString().slice(0, 10));
    setMotif('');
    setErreurs({});
    cloturer.reset();
  };
  const remplacer = () => {
    if (!remplacee) return;
    const parsed = AffectationClotureSchema.safeParse({ dateFin, motif, version: remplacee.version });
    // A null date would be coerced to 1970: the end date is required here.
    if (!parsed.success || !dateFin) {
      setErreurs({
        dateFin: dateFin ? undefined : t('erreurs.champ.obligatoire'),
        motif: isMotifValid(motif) ? undefined : t('erreurs.champ.motifCourt'),
      });
      return;
    }
    cloturer.mutate(
      { ...parsed.data, id: remplacee.id },
      {
        onSuccess: () => {
          notifySuccess(t('e19.matiere.cloturee', { nom: nomComplet(remplacee.enseignant) }));
          setRemplacee(null);
          onAffecter(ligne.matiere.id);
        },
      },
    );
  };

  return (
    <>
      <FenetreDetail
        opened={opened && !remplacee && !annulee}
        onClose={onClose}
        size="lg"
        title={`${ligne.matiere.code} · ${localized(ligne.matiere.intitule, ligne.matiere.intituleEn)}`}
        actions={
          <>
            <Button variant="default" mr="auto" onClick={onClose}>
              {t('commun.actions.fermer')}
            </Button>
            <SiDroit fonction="F-67" niveau="E">
              <Button onClick={() => onAffecter(ligne.matiere.id)}>{t('e19.affectations.affecter')}</Button>
            </SiDroit>
          </>
        }
      >
        <span className={classes.sousTitre}>
          {t('e19.affectation.contexte', {
            formation: formationLongue(formation),
            credits: ligne.matiere.credits,
            ue: ligne.ue.code,
          })}
        </span>
        {liste.length === 0 ? (
          <EmptyState icon="person_search" title={t('e19.matiere.aucune')} />
        ) : (
          <div className={classes.cadreTableau}>
            <table className={classes.tableau}>
              <thead>
                <tr>
                  <th>{t('e19.affectation.enseignant')}</th>
                  <th>{t('e19.detail.colonnes.role')}</th>
                  <th>{t('e19.formulaire.colonnes.groupe')}</th>
                  <th className={classes.droite}>{t('e19.formulaire.colonnes.volume')}</th>
                  <th>{t('e19.matiere.depuis')}</th>
                  <th>{t('e19.formulaire.colonnes.etat')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {liste.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <strong>{nomComplet(a.enseignant)}</strong>
                    </td>
                    <td>{t(`e19.roles.${a.role}`)}</td>
                    <td>{a.groupeTd ?? t('e19.affectation.cm')}</td>
                    <td className={classes.droite}>{heures(a.volumeHoraire, h)}</td>
                    <td>{formatDate(a.dateDebut)}</td>
                    <td>
                      <StatusBadge tone={a.statut === 'VALIDEE' ? 'success' : 'warning'}>
                        {t(`e19.statuts.${a.statut}`)}
                      </StatusBadge>
                    </td>
                    <td className={classes.droite}>
                      <SiDroit fonction="F-67" niveau="E">
                        <Group gap={6} justify="flex-end" wrap="nowrap">
                          <Button size="compact-sm" variant="default" onClick={() => ouvrirRemplacement(a)}>
                            {t('e19.matiere.remplacer')}
                          </Button>
                          <Button
                            size="compact-sm"
                            variant="outline"
                            color="brick"
                            onClick={() => (annuler.reset(), setAnnulee(a))}
                          >
                            {t('commun.actions.annuler')}
                          </Button>
                        </Group>
                      </SiDroit>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </FenetreDetail>

      <FenetreFormulaire
        opened={opened && !!remplacee}
        onClose={() => setRemplacee(null)}
        size="md"
        title={remplacee ? t('e19.matiere.remplacerTitre', { nom: nomComplet(remplacee.enseignant) }) : ''}
        dirty={motif.length > 0}
        onSubmit={remplacer}
        submitLabel={t('e19.matiere.cloturerEtAffecter')}
        submitting={cloturer.isPending}
        error={cloturer.error}
      >
        <DatesProvider settings={{ locale: i18n.language }}>
          <DateInput
            label={t('e19.matiere.dateFin')}
            withAsterisk
            valueFormat="DD/MM/YYYY"
            value={dateFin}
            onChange={(v) => setDateFin(v)}
            error={erreurs.dateFin}
            data-autofocus
          />
        </DatesProvider>
        <ChampMotif value={motif} onChange={(e) => setMotif(e.currentTarget.value)} error={erreurs.motif} />
      </FenetreFormulaire>

      <ConfirmationSensible
        opened={opened && !!annulee}
        onClose={() => setAnnulee(null)}
        title={annulee ? t('e19.matiere.annulerTitre', { nom: nomComplet(annulee.enseignant) }) : ''}
        consequences={t('e19.matiere.annulerConsequences')}
        confirmLabel={t('e19.matiere.annulerConfirmer')}
        requireMotif
        submitting={annuler.isPending}
        error={annuler.error}
        onConfirm={(m) =>
          annulee &&
          annuler.mutate(
            { id: annulee.id, motif: m, version: annulee.version },
            {
              onSuccess: () => {
                notifySuccess(t('e19.matiere.annulee', { nom: nomComplet(annulee.enseignant) }));
                setAnnulee(null);
              },
            },
          )
        }
      />
    </>
  );
}
