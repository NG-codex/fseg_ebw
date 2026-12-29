// Connexion, déconnexion, changement de mot de passe (É-01, I1-01). Chaque tentative est journalisée dans la
// transaction qui l'accompagne (invariant 2) : CONNEXION_REUSSIE, CONNEXION_ECHOUEE, COMPTE_BLOQUE…
// Le message d'échec ne dit jamais si c'est l'identifiant ou le mot de passe qui est faux.
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { ChangementMotDePasse } from '@fseg/contrats';
import { AuditService } from '../audit/audit.service.js';
import { erreurs } from '../commun/erreurs.js';
import { hacherMotDePasse, verifierMotDePasse } from '../comptes/mot-de-passe.js';
import { CONFIG, type Config } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService, type UtilisateurConnecte } from './sessions.service.js';

@Injectable()
export class AuthService implements OnModuleInit {
  // Hachage factice vérifié quand l'identifiant est inconnu : même durée de réponse que pour un compte existant.
  private hachageFactice = '';

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async onModuleInit(): Promise<void> {
    this.hachageFactice = await hacherMotDePasse('compte-inexistant-0000');
  }

  // Renvoie le jeton de la nouvelle session.
  async connecter(
    identifiant: string,
    motDePasse: string,
    adresseIp: string | undefined,
  ): Promise<{ jeton: string; utilisateurId: string }> {
    const db = this.prisma.client;
    const u = await db.utilisateur.findUnique({ where: { identifiant }, include: { roles: true } });

    if (!u) {
      await verifierMotDePasse(this.hachageFactice, motDePasse);
      await this.audit.ecrireSeul({
        action: 'CONNEXION_ECHOUEE',
        objet: 'Utilisateur',
        objetId: identifiant,
        utilisateurId: null,
        motif: 'IDENTIFIANT_INCONNU',
      });
      throw erreurs.identifiantsInvalides();
    }
    // Compte bloqué : refusé même avec le bon mot de passe, jusqu'à la fin du blocage (É-01 critère 3).
    if (u.bloqueJusqua && u.bloqueJusqua > new Date()) {
      await this.audit.ecrireSeul({
        action: 'CONNEXION_REFUSEE',
        objet: 'Utilisateur',
        objetId: u.id,
        utilisateurId: u.id,
        motif: 'COMPTE_BLOQUE',
      });
      throw erreurs.tropDeTentatives({ jusqua: u.bloqueJusqua.toISOString() });
    }
    if (!(await verifierMotDePasse(u.motDePasseHash, motDePasse))) {
      await db.$transaction(async (tx) => {
        // Incrément atomique en base, puis décision sur la valeur relue : deux échecs simultanés sur le même compte
        // comptent pour deux (une lecture suivie d'une réécriture n'en compterait qu'un).
        const { echecsConnexion: echecs } = await tx.utilisateur.update({
          where: { id: u.id },
          data: { echecsConnexion: { increment: 1 } },
          select: { echecsConnexion: true },
        });
        const bloque = echecs >= this.config.TENTATIVES_CONNEXION_MAX;
        if (bloque)
          await tx.utilisateur.update({
            where: { id: u.id },
            data: {
              echecsConnexion: 0,
              bloqueJusqua: new Date(Date.now() + this.config.DUREE_BLOCAGE_MINUTES * 60_000),
            },
          });
        await this.audit.ecrire(tx, {
          action: 'CONNEXION_ECHOUEE',
          objet: 'Utilisateur',
          objetId: u.id,
          utilisateurId: u.id,
          nouvelleValeur: { echecs },
        });
        if (bloque)
          await this.audit.ecrire(tx, {
            action: 'COMPTE_BLOQUE',
            objet: 'Utilisateur',
            objetId: u.id,
            utilisateurId: u.id,
            nouvelleValeur: { minutes: this.config.DUREE_BLOCAGE_MINUTES },
          });
      });
      throw erreurs.identifiantsInvalides();
    }
    const profils = this.sessions.profilsActifs(u.roles);
    if (u.statut !== 'ACTIF' || profils.length === 0) {
      await this.audit.ecrireSeul({
        action: 'CONNEXION_REFUSEE',
        objet: 'Utilisateur',
        objetId: u.id,
        utilisateurId: u.id,
        motif: u.statut !== 'ACTIF' ? `COMPTE_${u.statut}` : 'AUCUN_PROFIL_ACTIF',
      });
      throw u.statut !== 'ACTIF' ? erreurs.compteInactif() : erreurs.compteSansProfil();
    }
    const jeton = await db.$transaction(async (tx) => {
      await tx.utilisateur.update({
        where: { id: u.id },
        data: { echecsConnexion: 0, bloqueJusqua: null, derniereConnexion: new Date() },
      });
      const j = await this.sessions.ouvrir(tx, u.id, adresseIp);
      await this.audit.ecrire(tx, {
        action: 'CONNEXION_REUSSIE',
        objet: 'Utilisateur',
        objetId: u.id,
        utilisateurId: u.id,
      });
      return j;
    });
    return { jeton, utilisateurId: u.id };
  }

  async deconnecter(utilisateur: UtilisateurConnecte): Promise<void> {
    await this.prisma.client.$transaction(async (tx) => {
      await this.sessions.fermer(utilisateur.sessionId, 'DECONNEXION', tx);
      await this.audit.ecrire(tx, { action: 'DECONNEXION', objet: 'Utilisateur', objetId: utilisateur.id });
    });
  }

  // É-01 V02 : l'ancien mot de passe est exigé, sauf au changement obligatoire de la première connexion.
  // Les autres sessions du compte sont fermées ; la session en cours reste ouverte.
  async changerMotDePasse(utilisateur: UtilisateurConnecte, demande: ChangementMotDePasse): Promise<void> {
    const u = await this.prisma.client.utilisateur.findUniqueOrThrow({ where: { id: utilisateur.id } });
    if (!u.doitChangerMotDePasse) {
      if (!demande.ancienMotDePasse)
        throw erreurs.regleMetier('erreurs.motDePasse.ancienRequis', undefined, 'ancienMotDePasse');
      if (!(await verifierMotDePasse(u.motDePasseHash, demande.ancienMotDePasse))) {
        throw erreurs.regleMetier('erreurs.motDePasse.ancienIncorrect', undefined, 'ancienMotDePasse');
      }
    }
    if (demande.nouveauMotDePasse.toLowerCase() === u.identifiant.toLowerCase()) {
      throw erreurs.regleMetier('erreurs.motDePasse.identiqueIdentifiant', undefined, 'nouveauMotDePasse');
    }
    if (await verifierMotDePasse(u.motDePasseHash, demande.nouveauMotDePasse)) {
      throw erreurs.regleMetier('erreurs.motDePasse.inchange', undefined, 'nouveauMotDePasse');
    }
    const hache = await hacherMotDePasse(demande.nouveauMotDePasse);
    await this.prisma.client.$transaction(async (tx) => {
      await tx.utilisateur.update({
        where: { id: u.id },
        data: { motDePasseHash: hache, doitChangerMotDePasse: false },
      });
      await this.sessions.fermerToutes(tx, u.id, 'MOT_DE_PASSE_CHANGE', utilisateur.sessionId);
      await this.audit.ecrire(tx, { action: 'MOT_DE_PASSE_CHANGE', objet: 'Utilisateur', objetId: u.id }); // jamais la valeur
    });
  }
}
