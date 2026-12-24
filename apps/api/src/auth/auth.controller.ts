// Routes de connexion et du compte connecté (É-01, contrat de l'interface § 2.1).
import { Body, Controller, Get, HttpCode, Inject, Patch, Post, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  ChangementLangueSchema,
  ChangementMotDePasseSchema,
  ConnexionSchema,
  type ChangementMotDePasse,
  type Connexion,
  type Moi,
} from '@fseg/contrats';
import { AuditService } from '../audit/audit.service.js';
import { erreurs } from '../commun/erreurs.js';
import { corps } from '../commun/validation.js';
import { Connecte, Public } from '../comptes/droits.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { CONFIG, type Config } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import { LimiteurParIp } from './limiteur.js';
import type { RequeteAuthentifiee } from './garde-acces.js';
import { COOKIE_SESSION, SessionsService, type UtilisateurConnecte } from './sessions.service.js';

@Controller()
export class AuthController {
  private readonly limiteur: LimiteurParIp;

  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly habilitations: HabilitationsService,
    private readonly sessions: SessionsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {
    this.limiteur = new LimiteurParIp(config.CONNEXIONS_PAR_MINUTE_ET_IP);
  }

  @Post('auth/connexion')
  @Public()
  @HttpCode(200)
  async connexion(
    @Body(corps(ConnexionSchema)) c: Connexion,
    @Req() req: RequeteAuthentifiee,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Moi> {
    if (!this.limiteur.accepter(req.ip)) throw erreurs.tropDeTentatives();
    const { jeton, utilisateurId } = await this.auth.connecter(c.identifiant, c.motDePasse, req.ip);
    res.cookie(COOKIE_SESSION, jeton, {
      httpOnly: true,
      sameSite: 'strict',
      secure: this.config.NODE_ENV === 'production',
      path: '/api',
    });
    return this.moiDe(utilisateurId);
  }

  @Post('auth/deconnexion')
  @Connecte()
  @HttpCode(204)
  async deconnexion(@Req() req: RequeteAuthentifiee, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.deconnecter(req.utilisateur!);
    res.clearCookie(COOKIE_SESSION, { path: '/api' });
  }

  @Post('auth/mot-de-passe')
  @Connecte()
  @HttpCode(204)
  async motDePasse(
    @Body(corps(ChangementMotDePasseSchema)) d: ChangementMotDePasse,
    @Req() req: RequeteAuthentifiee,
  ): Promise<void> {
    await this.auth.changerMotDePasse(req.utilisateur!, d);
  }

  @Get('moi')
  @Connecte()
  moi(@Req() req: RequeteAuthentifiee): Promise<Moi> {
    return this.moiDe(req.utilisateur!.id);
  }

  @Patch('moi/langue')
  @Connecte()
  async langue(
    @Body(corps(ChangementLangueSchema)) d: { langue: 'fr' | 'en' },
    @Req() req: RequeteAuthentifiee,
  ): Promise<Moi> {
    const u: UtilisateurConnecte = req.utilisateur!;
    const langue = d.langue === 'en' ? 'EN' : 'FR';
    await this.prisma.client.$transaction(async (tx) => {
      await tx.utilisateur.update({ where: { id: u.id }, data: { langue } });
      await this.audit.ecrire(tx, {
        action: 'LANGUE_MODIFIEE',
        objet: 'Utilisateur',
        objetId: u.id,
        ancienneValeur: { langue: u.langue },
        nouvelleValeur: { langue },
      });
    });
    if (req.contexte) req.contexte.langue = langue;
    return this.moiDe(u.id);
  }

  private async moiDe(utilisateurId: string): Promise<Moi> {
    const u = await this.prisma.client.utilisateur.findUniqueOrThrow({
      where: { id: utilisateurId },
      include: { roles: true },
    });
    // Mêmes profils que la session : un profil RE ou SJ non encore validé par RF n'apparaît pas (É-20).
    const roles = u.roles.filter((r) => this.sessions.enVigueur(r));
    const codes = roles.map((r) => r.profil);
    return {
      id: u.id,
      identifiant: u.identifiant,
      nom: u.nom,
      prenoms: u.prenoms,
      langue: u.langue === 'EN' ? 'en' : 'fr',
      doitChangerMotDePasse: u.doitChangerMotDePasse,
      profils: roles.map((r) => ({
        code: r.profil,
        libelle: this.habilitations.libelle(r.profil, 'FR'),
        libelleEn: this.habilitations.libelle(r.profil, 'EN'),
        perimetre: (r.perimetre as Record<string, unknown> | null) ?? null,
      })),
      // Le compte qui doit changer son mot de passe n'a encore aucun droit (É-01 critère 4).
      droits: u.doitChangerMotDePasse ? {} : this.habilitations.droitsEffectifs(codes),
      // Menu allégé (DA-79) : entrées montrées malgré des droits de lecture seule.
      menuLecture: u.doitChangerMotDePasse ? [] : this.habilitations.menuLecture(codes),
      phaseLivree: this.config.PHASE_LIVREE,
    };
  }
}
