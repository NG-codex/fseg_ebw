import type { CodeControleEffectifs, CoherenceEpreuve, EtudiantSansEnTete } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { Banner, type BannerTone } from '../../components/Banner';
import { StatusBadge } from '../../components/StatusBadge';
import { formatNumber } from '../../i18n/formats';
import { CONTROLE_DE, etatControle, LIGNES_EFFECTIFS, TONS_EFFECTIFS } from './effectifs';
import { nomComplet } from './libelles';
import classes from './PageEnTetes.module.css';

// More present than allowed to compose is explained by the copies "composed without authorisation", already flagged:
// a warning. The other gaps cannot be explained by the data: they block the end of the entry or call for a decision.
const TONS_ALERTE: Record<CodeControleEffectifs, BannerTone> = {
  SOLVABLES_INSCRITS: 'danger',
  PRESENTS_SOLVABLES: 'warning',
  COPIES_PRESENTS: 'danger',
  EN_TETES_COPIES: 'danger',
};

type Props = {
  coherence: CoherenceEpreuve;
  /** Only expected student without a header, named when the server proposes one and the account may read the list. */
  propose?: EtudiantSansEnTete;
  /** The account links the copy itself (F-20 V): the sentence "the examinations officer links it" is not shown. */
  peutRattacher?: boolean;
};

/**
 * Numbers of an épreuve and their checks (RG-58): registered, allowed to compose, present, copies, linked headers;
 * one alert per failed check, then what to do about a copy whose student is unknown. The only expected student
 * without a header is proposed; with several copies or candidates, the examinations officer decides. No anonymity
 * number, and no identity but the proposed student (É-10 only).
 */
export function ControlesEffectifs({ coherence, propose, peutRattacher = false }: Props) {
  const { t } = useTranslation();
  const { copiesNonRattachees, enTetesRestants, candidats, resolution } = coherence.identification;
  const restants = enTetesRestants ?? 0;

  const suite = () => {
    if (resolution === 'PROPOSITION') {
      // One copy without a student, or one header still to be entered: in both cases a single candidate is left.
      const cle = copiesNonRattachees === 1 ? 'propositionCopie' : 'propositionEnTete';
      return (
        <Banner tone="info" icon="lightbulb" title={t('e10.effectifs.suites.proposition')}>
          <div>
            {propose
              ? t(`e10.effectifs.suites.${cle}Nom`, {
                  nom: nomComplet(propose),
                  matricule: propose.matricule,
                  formation: propose.formation,
                })
              : t(`e10.effectifs.suites.${cle}`)}
          </div>
          {propose && !propose.autorise && <div>{t('e10.effectifs.suites.nonAutorise')}</div>}
          {copiesNonRattachees === 1 && !peutRattacher && <div>{t('e10.effectifs.suites.parResponsable')}</div>}
        </Banner>
      );
    }
    if (resolution === 'ARBITRAGE')
      return (
        <Banner tone="warning" icon="gavel" title={t('e10.effectifs.suites.aTrancher')}>
          {t('e10.effectifs.suites.arbitrage', { copies: copiesNonRattachees, candidats })}
        </Banner>
      );
    if (resolution === 'SANS_CANDIDAT')
      return (
        <Banner tone="warning" icon="gavel" title={t('e10.effectifs.suites.aTrancher')}>
          {copiesNonRattachees > 0
            ? t('e10.effectifs.suites.sansCandidatCopie', { count: copiesNonRattachees })
            : t('e10.effectifs.suites.sansCandidatEnTete', { count: restants })}
        </Banner>
      );
    return null;
  };

  return (
    <>
      <table className={classes.effectifs} aria-label={t('e10.effectifs.aria')}>
        <tbody>
          {LIGNES_EFFECTIFS.map((ligne) => {
            const code = CONTROLE_DE[ligne];
            const controle = code ? etatControle(coherence, code) : undefined;
            const nombre = coherence.effectifs[ligne];
            return (
              <tr key={ligne}>
                <th scope="row">
                  {t(`e10.effectifs.lignes.${ligne}`)}
                  <span className={classes.effectifAide}>{t(`e10.effectifs.aides.${ligne}`)}</span>
                </th>
                <td className={classes.effectifNombre}>
                  {nombre === null ? t('e10.effectifs.aSaisir') : formatNumber(nombre)}
                </td>
                <td className={classes.effectifEtat}>
                  {controle && (
                    <StatusBadge tone={TONS_EFFECTIFS[controle.etat]}>
                      {t(`e10.effectifs.etats.${controle.etat}`)}
                    </StatusBadge>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {coherence.controles
        .filter((c) => c.etat === 'ALERTE')
        .map((c) => (
          <Banner key={c.code} tone={TONS_ALERTE[c.code]}>
            {t(`e10.effectifs.alertes.${c.code}`, { ...coherence.effectifs, count: c.ecart ?? 0 })}
          </Banner>
        ))}
      {coherence.effectifs.presents === null && <Banner tone="info">{t('e10.effectifs.attentePresents')}</Banner>}
      {suite()}
      {resolution === 'AUCUNE' && restants > 0 && (
        <p className={classes.aide}>{t('e10.effectifs.restants', { count: restants })}</p>
      )}
    </>
  );
}
