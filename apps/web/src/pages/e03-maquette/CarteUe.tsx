import type { Ue } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { localized } from '../../i18n/formats';
import { formatDecimal } from './decimaux';
import classes from './e03.module.css';

type Props = {
  ue: Ue;
  /** Semester as numbered by the maquette (Licence 3 → 5 and 6). */
  semestre: number;
  /** Reason why the maquette is read-only (closed year), otherwise null. */
  raisonLecture: string | null;
  onModifier: () => void;
  onAjouterMatiere: () => void;
  onOuvrirMatiere: (id: string) => void;
};

/**
 * UE card of the maquette (V07): code in fixed-width figures and serif title, "n crédits · Semestre s" under it, then
 * "CODE · LIBELLÉ · %EE · %TD · %TPE · CRÉDITS" and the responsible teacher. Credits that differ from the sum of the
 * matières are flagged (RG-05, `coherente` computed by the server).
 */
export function CarteUe({ ue, semestre, raisonLecture, onModifier, onAjouterMatiere, onOuvrirMatiere }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const ecrire = can('F-03', 'E');
  // RG-05 checked by the server: declared credits equal the sum of the courses, and at least one course.
  const sommeMatieres = ue.creditsMatieres;
  const coherent = ue.coherente;
  const titre = t('e03.ue.titreCarte', {
    code: ue.code,
    intitule: localized(ue.intitule, ue.intituleEn),
    credits: formatDecimal(ue.credits),
    semestre,
  });
  const ajouter = ecrire && (
    <ActionDesactivee
      size="xs"
      variant="default"
      leftSection={<Icon name="add" size={16} />}
      reason={raisonLecture}
      onClick={onAjouterMatiere}
    >
      {t('e03.matiere.ajouter')}
    </ActionDesactivee>
  );
  const intituleUe = (
    <>
      <span className={`fseg-code ${classes.ueCode}`}>{ue.code}</span>
      <span>{localized(ue.intitule, ue.intituleEn)}</span>
    </>
  );
  // The title opens the UE form (pencil after the title), as long as the maquette is writable.
  const intitule =
    ecrire && !raisonLecture ? (
      <button
        type="button"
        className={classes.ueTitreBouton}
        title={t('e03.ue.modifier', { code: ue.code })}
        onClick={onModifier}
      >
        {intituleUe}
        <Icon name="edit" size={16} />
      </button>
    ) : (
      intituleUe
    );

  return (
    <section className={coherent ? classes.ue : classes.ueAlerte} aria-label={titre}>
      <div className={classes.ueEntete}>
        <div className={classes.ueTexte}>
          <h3 className={classes.ueTitre}>{intitule}</h3>
          <div className={classes.ueMeta}>
            <span>{t('e03.ue.meta', { credits: formatDecimal(ue.credits), semestre })}</span>
            {coherent ? (
              <StatusBadge tone="success" icon={<Icon name="check_circle" size={14} />}>
                {t('e03.ue.creditsCoherents')}
              </StatusBadge>
            ) : (
              <StatusBadge tone="warning" icon={<Icon name="warning" size={14} />}>
                {ue.matieres.length === 0
                  ? t('e03.ue.sansMatiere')
                  : t('e03.ue.ecartCredits', {
                      code: ue.code,
                      declares: formatDecimal(ue.credits),
                      matieres: formatDecimal(sommeMatieres),
                    })}
              </StatusBadge>
            )}
          </div>
        </div>
        {ajouter && <div className={classes.ueActions}>{ajouter}</div>}
      </div>
      {ue.matieres.length > 0 && (
        <table className={`${classes.tableau} ${classes.cliquable}`}>
          <thead>
            <tr>
              <th style={{ width: 110 }}>{t('e03.matiere.colonnes.code')}</th>
              <th>{t('e03.matiere.colonnes.libelle')}</th>
              <th className={classes.num}>{t('e03.matiere.colonnes.ee')}</th>
              <th className={classes.num}>{t('e03.matiere.colonnes.td')}</th>
              <th className={classes.num}>{t('e03.matiere.colonnes.tpe')}</th>
              <th className={classes.num}>{t('e03.matiere.colonnes.credits')}</th>
              <th>{t('e03.matiere.colonnes.enseignant')}</th>
            </tr>
          </thead>
          <tbody>
            {[...ue.matieres]
              .sort((a, b) => a.code.localeCompare(b.code))
              .map((m) => (
                <tr
                  key={m.id}
                  tabIndex={0}
                  onClick={() => onOuvrirMatiere(m.id)}
                  onKeyDown={(e) => e.key === 'Enter' && onOuvrirMatiere(m.id)}
                >
                  <td className={`fseg-code ${classes.codeMatiere}`}>{m.code}</td>
                  <td>{localized(m.intitule, m.intituleEn)}</td>
                  <td className={classes.num}>{pourcentage(m.poidsEe)}</td>
                  <td className={classes.num}>{pourcentage(m.poidsTd)}</td>
                  <td className={classes.num}>{pourcentage(m.poidsTpe)}</td>
                  <td className={classes.num}>
                    <strong>{formatDecimal(m.credits)}</strong>
                  </td>
                  <td className={classes.enseignant}>
                    {m.responsable ? (
                      `${m.responsable.nom} ${m.responsable.prenoms}`
                    ) : m.responsable === null ? (
                      <StatusBadge tone="warning">{t('e03.matiere.sansResponsable')}</StatusBadge>
                    ) : (
                      <span className={classes.tiret}>—</span>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Share of a component of the final mark; "–" when the matière has none (as on the official maquette). */
function pourcentage(valeur: number) {
  return valeur === 0 ? <span className={classes.tiret}>–</span> : valeur;
}
