// Sessions de connexion (É-01, DA-29) : jeton aléatoire de 256 bits remis dans un cookie HttpOnly, SameSite=Strict ;
// la base ne garde que son empreinte SHA-256 (un vol de la base ne donne aucune session). Expiration après
// DUREE_INACTIVITE_MINUTES sans activité ; une session expirée est fermée à sa première utilisation.
import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { CONFIG, type Config } from '../config/config.js';
import { erreurs } from '../commun/erreurs.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';

export const COOKIE_SESSION = 'fseg_session';
// La dernière activité n'est réécrite qu'au plus une fois par minute (évite une écriture à chaque requête).
const PRECISION_ACTIVITE_MS = 60_000;

export const empreinteJeton = (jeton: string) => createHash('sha256').update(jeton).digest('hex');

export interface UtilisateurConnecte {
  id: string;
  sessionId: string;
  identifiant: string;
  nom: string;
  prenoms: string;
  langue: 'FR' | 'EN';
  doitChangerMotDePasse: boolean;
  // Profils en cours de validité, connus de habilitations.yaml, avec leur périmètre éventuel.
  profils: { code: string; perimetre: Prisma.JsonValue | null }[];
}

type Tx = Prisma.TransactionClient;

export interface RoleAffecte {
  profil: string;
  actif: boolean;
  valideDu: Date | null;
  valideAu: Date | null;
  valideParId: string | null;
  validationRequise: boolean;
  perimetre: Prisma.JsonValue | null;
}

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly habilitations: HabilitationsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async ouvrir(tx: Tx, utilisateurId: string, adresseIp: string | undefined): Promise<string> {
    const jeton = randomBytes(32).toString('base64url');
    await tx.sessionConnexion.create({ data: { utilisateurId, empreinteJeton: empreinteJeton(jeton), adresseIp } });
    return jeton;
  }

  // Utilisateur de la session portée par le jeton, ou 401 NON_AUTHENTIFIE.
  async authentifier(jeton: string | undefined): Promise<UtilisateurConnecte> {
    if (!jeton) throw erreurs.nonAuthentifie();
    const session = await this.prisma.client.sessionConnexion.findUnique({
      where: { empreinteJeton: empreinteJeton(jeton) },
      include: { utilisateur: { include: { roles: true } } },
    });
    if (!session || session.fermeeLe) throw erreurs.nonAuthentifie();
    const maintenant = Date.now();
    const limite = session.derniereActivite.getTime() + this.config.DUREE_INACTIVITE_MINUTES * 60_000;
    if (maintenant > limite) {
      await this.fermer(session.id, 'EXPIRATION');
      throw erreurs.nonAuthentifie();
    }
    const u = session.utilisateur;
    if (u.statut !== 'ACTIF') {
      await this.fermer(session.id, 'COMPTE_INACTIF');
      throw erreurs.nonAuthentifie();
    }
    if (maintenant - session.derniereActivite.getTime() > PRECISION_ACTIVITE_MS) {
      await this.prisma.client.sessionConnexion.update({
        where: { id: session.id },
        data: { derniereActivite: new Date() },
      });
    }
    return {
      id: u.id,
      sessionId: session.id,
      identifiant: u.identifiant,
      nom: u.nom,
      prenoms: u.prenoms,
      langue: u.langue,
      doitChangerMotDePasse: u.doitChangerMotDePasse,
      profils: this.profilsActifs(u.roles),
    };
  }

  // Profils utilisables aujourd'hui : actifs, dans leur période de validité, connus du fichier des habilitations
  // et, pour ceux de `validation_affectation` (RE, SJ), validés par le responsable de la faculté (É-20, F-53 V).
  profilsActifs(roles: RoleAffecte[]): { code: string; perimetre: Prisma.JsonValue | null }[] {
    return roles.filter((r) => this.enVigueur(r)).map((r) => ({ code: r.profil, perimetre: r.perimetre }));
  }

  // L'affectation attend-elle la validation de RF ? Profil de validation_affectation (RE, SJ), ou cumul incompatible
  // soumis à son approbation (separation.approbation_rf).
  aValider(r: Pick<RoleAffecte, 'profil' | 'validationRequise'>): boolean {
    return this.habilitations.aValider(r.profil) || r.validationRequise;
  }

  enVigueur(r: RoleAffecte, maintenant = new Date()): boolean {
    return (
      r.actif &&
      this.habilitations.existe(r.profil) &&
      (!this.aValider(r) || r.valideParId !== null) &&
      (!r.valideDu || r.valideDu <= maintenant) &&
      (!r.valideAu || r.valideAu >= maintenant)
    );
  }

  async fermer(sessionId: string, motif: string, tx: Tx = this.prisma.client): Promise<void> {
    await tx.sessionConnexion.updateMany({
      where: { id: sessionId, fermeeLe: null },
      data: { fermeeLe: new Date(), motifFermeture: motif },
    });
  }

  // Ferme toutes les sessions d'un compte (désactivation, changement de mot de passe), sauf éventuellement une.
  async fermerToutes(tx: Tx, utilisateurId: string, motif: string, sauf?: string): Promise<void> {
    await tx.sessionConnexion.updateMany({
      where: { utilisateurId, fermeeLe: null, ...(sauf ? { id: { not: sauf } } : {}) },
      data: { fermeeLe: new Date(), motifFermeture: motif },
    });
  }
}
