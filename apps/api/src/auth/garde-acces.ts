// Garde global (invariant 4, I1-01 et I1-02) : pour chaque requête, dans l'ordre :
//  1. requête d'écriture venue d'une autre origine que l'application → 403 ORIGINE_REFUSEE (avec le cookie
//     SameSite=Strict, protection contre la falsification de requête, DA-29) ;
//  2. route sans déclaration d'accès → refusée (une route oubliée n'est jamais ouverte par défaut) ;
//  3. @Public() → accès ; sinon la session est exigée (401 NON_AUTHENTIFIE) ;
//  4. mot de passe à changer (première connexion, É-01 critère 4) → seules les routes @Connecte() répondent ;
//  5. @Droit('F-xx', niveau) → le droit doit être accordé par un profil actif (403 DROIT_INSUFFISANT).
// Les périmètres (ENS : ses matières ; RE : les examens dans le journal) sont appliqués par chaque service.
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import type { RequeteAvecContexte } from '../commun/contexte.js';
import { type Acces, CLE_ACCES } from '../comptes/droits.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { COOKIE_SESSION, SessionsService, type UtilisateurConnecte } from './sessions.service.js';

export type RequeteAuthentifiee = RequeteAvecContexte & { utilisateur?: UtilisateurConnecte };

const ECRITURES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function origineAcceptee(req: Request): boolean {
  const origine = req.headers.origin;
  if (!origine || !ECRITURES.has(req.method)) return true; // client sans navigateur, ou lecture
  try {
    return new URL(origine).host === req.headers.host;
  } catch {
    return false;
  }
}

@Injectable()
export class GardeAcces implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly habilitations: HabilitationsService,
  ) {}

  async canActivate(contexte: ExecutionContext): Promise<boolean> {
    const req = contexte.switchToHttp().getRequest<RequeteAuthentifiee>();
    if (!origineAcceptee(req)) throw new ErreurApi(403, 'ORIGINE_REFUSEE');

    const acces = this.reflector.getAllAndOverride<Acces | undefined>(CLE_ACCES, [
      contexte.getHandler(),
      contexte.getClass(),
    ]);
    if (!acces) throw erreurs.droitInsuffisant(); // route sans @Droit / @Connecte / @Public
    if (acces.type === 'public') return true;

    const utilisateur = await this.sessions.authentifier(req.cookies?.[COOKIE_SESSION] as string | undefined);
    req.utilisateur = utilisateur;
    if (req.contexte) {
      req.contexte.utilisateurId = utilisateur.id;
      req.contexte.profils = utilisateur.profils.map((p) => p.code);
      req.contexte.langue = utilisateur.langue; // langue du compte, prioritaire sur Accept-Language
    }

    if (acces.type === 'connecte') return true;
    if (utilisateur.doitChangerMotDePasse) throw new ErreurApi(403, 'MOT_DE_PASSE_A_CHANGER');
    const codes = utilisateur.profils.map((p) => p.code);
    if (!this.habilitations.autorise(codes, acces.fonction, acces.niveau)) {
      throw erreurs.droitInsuffisant({ fonction: acces.fonction, niveau: acces.niveau });
    }
    return true;
  }
}
