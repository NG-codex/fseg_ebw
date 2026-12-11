// Année académique et jeu de règles en vigueur, communs aux modules (dossier § 6). Le jeu de règles est relu en
// base et revalidé par JeuReglesSchema : aucune valeur de seuil n'est écrite dans le code (invariant 7).
import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { JeuReglesSchema, type JeuRegles } from '@fseg/contrats';
import type { AnneeAcademique } from '../generated/prisma/client.js';
import { erreurs } from '../commun/erreurs.js';
import { Droit } from '../comptes/droits.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AnneesService {
  constructor(private readonly prisma: PrismaService) {}

  // L'année demandée, ou l'année ouverte la plus récente ; 422 si aucune.
  async anneeOuOuverte(anneeId?: string): Promise<AnneeAcademique> {
    const annee = anneeId
      ? await this.prisma.client.anneeAcademique.findUnique({ where: { id: anneeId } })
      : await this.prisma.client.anneeAcademique.findFirst({
          where: { statut: 'OUVERTE' },
          orderBy: { dateDebut: 'desc' },
        });
    if (!annee)
      throw anneeId
        ? erreurs.introuvable({ objet: 'AnneeAcademique' })
        : erreurs.regleMetier('erreurs.autorisations.sansAnnee');
    return annee;
  }

  // Jeu de règles en vigueur : la plus haute version validée de l'année, déjà entrée en vigueur ; null sinon.
  async jeuReglesEnVigueur(anneeId: string): Promise<{ id: string; version: number; parametres: JeuRegles } | null> {
    const jeu = await this.prisma.client.jeuRegles.findFirst({
      where: { anneeId, valideParId: { not: null }, dateEffet: { lte: new Date() } },
      orderBy: { version: 'desc' },
    });
    return jeu ? { id: jeu.id, version: jeu.version, parametres: JeuReglesSchema.parse(jeu.parametres) } : null;
  }
}

@Controller('annees')
export class AnneesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Droit('F-01', 'L')
  lister() {
    return this.prisma.client.anneeAcademique.findMany({ orderBy: { dateDebut: 'desc' } });
  }
}

@Module({ controllers: [AnneesController], providers: [AnneesService], exports: [AnneesService] })
export class ParametrageModule {}
