import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useMoi } from '../api/moi';
import { AccessDenied } from '../components/AccessDenied';
import { EcranChargement } from '../components/EcranChargement';
import { NotFoundPage } from '../components/NotFoundPage';
import { hasAnyRight } from '../droits/droits';

type Props = { fonctions: readonly string[]; phase: number; children: ReactNode };

/**
 * Route guard: sign-in required, then any mandatory password change, then a delivered phase and a right on at
 * least one function of the screen. The front end only hides; the server is authoritative (invariant 4).
 */
export function ProtectedRoute({ fonctions, phase, children }: Props) {
  const { data: moi, isPending } = useMoi();
  const { pathname, search } = useLocation();
  if (isPending) return <EcranChargement />;
  if (!moi) return <Navigate to={`/connexion?retour=${encodeURIComponent(pathname + search)}`} replace />;
  if (moi.doitChangerMotDePasse) return <Navigate to="/mot-de-passe" replace />;
  if (phase > moi.phaseLivree) return <NotFoundPage />;
  if (fonctions.length > 0 && !hasAnyRight(moi.droits, fonctions)) return <AccessDenied />;
  return <>{children}</>;
}
