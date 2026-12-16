import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { moiQueryKey, useMoi } from '../../api/moi';
import { APERCU } from '../../apercu/apercu';
import { CarteConnexion } from './CarteConnexion';
import { destinationApresConnexion } from './destination';
import { EcranConnexion } from './EcranConnexion';

/**
 * É-01 Sign-in (`/connexion`, public, outside the layout). `?expiree=1`: session expired after inactivity;
 * `?deconnecte=1`: signed out on purpose; `?retour=`: page to open once signed in.
 */
export function PageConnexion() {
  const [params] = useSearchParams();
  const sessionExpiree = params.get('expiree') === '1';
  const retour = params.get('retour');
  const navigate = useNavigate();
  const client = useQueryClient();

  // An expired session leaves a stale account in the cache: forget it so that only a new sign-in redirects.
  const [pret, setPret] = useState(!sessionExpiree);
  useEffect(() => {
    if (!sessionExpiree) return;
    client.setQueryData(moiQueryKey, null);
    setPret(true);
  }, [sessionExpiree, client]);
  const { data: moi } = useMoi();

  // A signed-in account leaves this page (the green panel folds into the side menu); the preview stays on it.
  useEffect(() => {
    if (pret && moi && !APERCU)
      navigate(destinationApresConnexion(moi, retour), { replace: true, state: { depuisConnexion: true } });
  }, [pret, moi, retour, navigate]);

  return (
    <EcranConnexion>
      <CarteConnexion avis={sessionExpiree ? 'expiree' : params.get('deconnecte') === '1' ? 'deconnecte' : null} />
    </EcranConnexion>
  );
}
