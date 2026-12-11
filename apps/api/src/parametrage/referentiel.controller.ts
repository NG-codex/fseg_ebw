// Référentiel des formations (listes déroulantes de l'interface) : cycles, niveaux, filières et spécialités, avec
// leurs deux intitulés (l'interface choisit selon la langue, à défaut le français). Données non sensibles, lues
// par tout compte connecté (les écrans de saisie, de recherche et de statistiques en ont tous besoin).
import { Controller, Get } from '@nestjs/common';
import type { CycleRef, FiliereRef, NiveauRef, SpecialiteRef } from '@fseg/contrats';
import { Connecte } from '../comptes/droits.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('referentiel')
export class ReferentielController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('cycles')
  @Connecte()
  async cycles(): Promise<CycleRef[]> {
    const cycles = await this.prisma.client.cycle.findMany({ orderBy: { code: 'asc' } });
    return cycles.map((c) => ({ id: c.id, code: c.code, libelle: c.libelle, libelleEn: c.libelleEn, actif: c.actif }));
  }

  @Get('niveaux')
  @Connecte()
  async niveaux(): Promise<NiveauRef[]> {
    const niveaux = await this.prisma.client.niveau.findMany({
      include: { cycle: true },
      orderBy: [{ ordre: 'asc' }, { code: 'asc' }],
    });
    return niveaux.map((n) => ({
      id: n.id,
      code: n.code,
      libelle: n.libelle,
      libelleEn: n.libelleEn,
      ordre: n.ordre,
      cycle: n.cycle.code,
      actif: n.cycle.actif,
    }));
  }

  @Get('filieres')
  @Connecte()
  async filieres(): Promise<FiliereRef[]> {
    const filieres = await this.prisma.client.filiere.findMany({ orderBy: { code: 'asc' } });
    return filieres.map((f) => ({ id: f.id, code: f.code, libelle: f.libelle, libelleEn: f.libelleEn }));
  }

  @Get('specialites')
  @Connecte()
  async specialites(): Promise<SpecialiteRef[]> {
    const specialites = await this.prisma.client.specialite.findMany({
      include: { filiere: true },
      orderBy: { code: 'asc' },
    });
    return specialites.map((s) => ({
      id: s.id,
      code: s.code,
      libelle: s.libelle,
      libelleEn: s.libelleEn,
      filiere: s.filiere.code,
      actif: s.actif,
    }));
  }
}
