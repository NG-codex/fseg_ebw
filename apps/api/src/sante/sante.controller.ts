// Point de santé (partie 96, P9) : sans authentification, sans aucune donnée métier. Sert au redémarrage
// automatique du conteneur et à la page « Système » de l'administrateur (É-20).
import { Controller, Get, Module } from '@nestjs/common';
import { Public } from '../comptes/droits.js';
import { PrismaService } from '../prisma/prisma.service.js';

const VERSION = process.env.npm_package_version ?? '0.0.0';

@Controller('sante')
export class SanteController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Public()
  async sante(): Promise<{ statut: 'ok' | 'degrade'; base: 'ok' | 'erreur'; version: string }> {
    let base: 'ok' | 'erreur' = 'ok';
    try {
      await this.prisma.client.$queryRaw`SELECT 1`;
    } catch {
      base = 'erreur';
    }
    return { statut: base === 'ok' ? 'ok' : 'degrade', base, version: VERSION };
  }
}

@Module({ controllers: [SanteController] })
export class SanteModule {}
