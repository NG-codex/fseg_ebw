import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { moiQueryKey, useMoi } from '../../api/moi';
import { APERCU } from '../../apercu/apercu';
import { CarteConnexion } from './CarteConnexion';
import { ChoixLangue } from './ChoixLangue';
import classes from './Connexion.module.css';
import { destinationApresConnexion } from './destination';
import { FondConnexion } from './FondConnexion';
import { LogosEtablissement } from './LogosEtablissement';
import { MotifsConnexion } from './MotifsConnexion';
import { PanneauInstitution } from './PanneauInstitution';
import { useNomsEtablissement } from './useEnTeteLocalise';

/**
 * É-01 Sign-in (`/connexion`, public, outside the layout), mockup V01: drawn background, application name on the
 * left, logos and sign-in card on the right. `?expiree=1`: session expired after
 * inactivity; `?retour=`: page to open once signed in.
 */
export function PageConnexion() {
  const [params] = useSearchParams();
  const sessionExpiree = params.get('expiree') === '1';
  const retour = params.get('retour');
  const navigate = useNavigate();
  const client = useQueryClient();
  const { universite, sigle } = useNomsEtablissement();

  // An expired session leaves a stale account in the cache: forget it so that only a new sign-in redirects.
  const [pret, setPret] = useState(!sessionExpiree);
  useEffect(() => {
    if (!sessionExpiree) return;
    client.setQueryData(moiQueryKey, null);
    setPret(true);
  }, [sessionExpiree, client]);
  const { data: moi } = useMoi();

  // A signed-in account leaves this page; the screen preview stays on it to show it.
  useEffect(() => {
    if (pret && moi && !APERCU) navigate(destinationApresConnexion(moi, retour), { replace: true });
  }, [pret, moi, retour, navigate]);

  return (
    <div className={classes.ecran}>
      <FondConnexion />
      <footer className={classes.pied}>
        <span>{universite}</span>
        <span aria-hidden="true">|</span>
        <span>{sigle}</span>
      </footer>
      <div className={classes.langue}>
        <ChoixLangue variante="clair" />
      </div>
      <div className={classes.scene}>
        <MotifsConnexion />
        <PanneauInstitution />
        <div className={classes.colonneDroite}>
          <LogosEtablissement />
          <CarteConnexion sessionExpiree={sessionExpiree} />
        </div>
      </div>
    </div>
  );
}
