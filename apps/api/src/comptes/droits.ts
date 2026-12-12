// Déclaration des droits de chaque route (invariant 4) : toute route porte exactement un de ces décorateurs,
// placé SOUS le décorateur de méthode HTTP (@Get, @Post…), où `pnpm docs:generer` et `docs:verifier` le lisent.
//   @Droit('F-xx', 'E' | 'V' | 'L')  droit sur une fonction de docs/habilitations.yaml (V et E incluent L) ;
//   @Connecte()                      tout compte connecté (son propre compte : /moi, déconnexion…) ;
//   @Public()                        sans connexion (connexion, point de santé, en-tête public).
// Le garde global (I1-02) refuse une route qui n'en porte aucun.
import { SetMetadata } from '@nestjs/common';

export type NiveauDroit = 'E' | 'V' | 'L';

export const CLE_ACCES = 'fseg:acces';

export type Acces =
  { type: 'public' } | { type: 'connecte' } | { type: 'droit'; fonction: string; niveau: NiveauDroit };

export const Public = () => SetMetadata(CLE_ACCES, { type: 'public' } satisfies Acces);
export const Connecte = () => SetMetadata(CLE_ACCES, { type: 'connecte' } satisfies Acces);
export const Droit = (fonction: `F-${string}`, niveau: NiveauDroit) =>
  SetMetadata(CLE_ACCES, { type: 'droit', fonction, niveau } satisfies Acces);
