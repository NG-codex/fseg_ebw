import type { AQuiLeTour as Circuit, EpreuveCircuit, RoleAttendu } from '@fseg/contrats';
import { Badge, Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { localized } from '../../i18n/formats';
import { lienEtape, profilsAttendus } from './circuit';
import classes from './TableauDeBord.module.css';

const ICONES: Record<EpreuveCircuit['etape'], string> = {
  EMARGES: 'how_to_reg',
  EN_TETES: 'badge',
  NOTES: 'edit_note',
  CONTROLE: 'fact_check',
  LEVEE: 'lock_open',
};

/**
 * "Whose turn" (É-02, DA-72): each exam paper in progress in the open sessions, the step it is at and the role it
 * waits for, spelt out with its code ("Awaiting marks - Exam mark entry operator (OSN)"). The papers that wait for
 * the account come first, with a link to the screen where it moves them on; the others stay folded. The server
 * decides the step and whether it waits for the account (its rights, never a profile code); no student identity.
 */
export function AQuiLeTour({ circuit }: { circuit: Circuit }) {
  const { t } = useTranslation();
  const [autresOuvertes, setAutresOuvertes] = useState(false);
  const miennes = circuit.epreuves.filter((e) => e.pourMoi);
  const autres = circuit.epreuves.filter((e) => !e.pourMoi);

  return (
    <section aria-labelledby="e02-tour">
      <h2 id="e02-tour" className={`fseg-titre ${classes.titreSection}`}>
        {t('e02.tour.titre')}
        {circuit.epreuves.length > 0 && (
          <small>
            {miennes.length > 0
              ? t('e02.tour.pourVous', { count: miennes.length })
              : t('e02.tour.enCours', { count: circuit.epreuves.length })}
          </small>
        )}
      </h2>
      <div className={classes.carte}>
        {circuit.epreuves.length === 0 ? (
          <EmptyState icon="task_alt" title={t('e02.tour.aucune')} />
        ) : (
          <>
            {miennes.length > 0 ? (
              <ul className={classes.aFaire} aria-label={t('e02.tour.listeMiennes')}>
                {miennes.map((e) => (
                  <li key={e.epreuveId}>
                    <LigneCircuit epreuve={e} roles={circuit.roles} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className={classes.tourRien}>{t('e02.tour.rienPourVous')}</p>
            )}
            {autres.length > 0 && (
              <div className={classes.tourAutres}>
                <Button
                  variant="subtle"
                  size="xs"
                  aria-expanded={autresOuvertes}
                  rightSection={<Icon name={autresOuvertes ? 'expand_less' : 'expand_more'} size={18} />}
                  onClick={() => setAutresOuvertes((o) => !o)}
                >
                  {t(autresOuvertes ? 'e02.tour.masquerAutres' : 'e02.tour.voirAutres', { count: autres.length })}
                </Button>
                {autresOuvertes && (
                  <ul className={classes.aFaire} aria-label={t('e02.tour.listeAutres')}>
                    {autres.map((e) => (
                      <li key={e.epreuveId}>
                        <LigneCircuit epreuve={e} roles={circuit.roles} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function LigneCircuit({ epreuve: e, roles }: { epreuve: EpreuveCircuit; roles: RoleAttendu[] }) {
  const { t } = useTranslation();
  const profils = profilsAttendus(e.attendu, roles);
  const attente = t('e02.tour.attente', {
    etape: t(`e02.tour.etapes.${e.etape}`),
    role: profils.length
      ? profils.join(', ')
      : t('e02.tour.droit', { fonction: e.attendu.fonction, niveau: e.attendu.niveau }),
  });
  const epreuve = `${e.code} - ${localized(e.intitule, e.intituleEn)}`;
  const contenu = (
    <>
      <Icon name={ICONES[e.etape]} size={24} className={classes.tourIcone} />
      <span>
        <span className={classes.quoi}>{epreuve}</span>
        <span className={classes.ou}>
          {t('e02.sessions.nom', { session: t(`typesSession.${e.type}`), semestre: e.semestre })}
        </span>
        <span className={classes.tourEtape}>
          {attente}
          {e.renvoi && (
            <Badge color="orange" variant="light" size="sm" ml={8}>
              {t('e02.tour.renvoi')}
            </Badge>
          )}
        </span>
      </span>
      {e.pourMoi && (
        <span className={classes.aller}>
          {t('e02.ouvrir')}
          <Icon name="chevron_right" size={18} />
        </span>
      )}
    </>
  );
  return e.pourMoi ? (
    <Link
      to={lienEtape(e)}
      className={`${classes.ligne} ${classes.tourLigne}`}
      aria-label={t('e02.tour.ouvrirEpreuve', { epreuve, attente })}
    >
      {contenu}
    </Link>
  ) : (
    <div className={`${classes.ligne} ${classes.tourLigne}`}>{contenu}</div>
  );
}
