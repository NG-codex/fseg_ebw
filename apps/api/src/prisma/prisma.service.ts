// Accès à la base pour l'API en fonctionnement : rôle fseg_app (DATABASE_URL_APP), sans UPDATE ni DELETE sur le
// journal d'audit ni DELETE sur les notes, paiements et décisions (contraintes C9 et C10). Les migrations et le
// jeu de données de développement passent, eux, par le rôle propriétaire fseg_admin (DATABASE_URL).
import { Global, Inject, Injectable, Module, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { CONFIG, type Config } from '../config/config.js';

// Le paramètre « schema » de l'adresse est propre à Prisma : il va à l'adaptateur, pas au pilote pg.
export function creerClientPrisma(url: string): PrismaClient {
  const adresse = new URL(url);
  const schema = adresse.searchParams.get('schema') ?? 'public';
  adresse.searchParams.delete('schema');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: adresse.toString() }, { schema }) });
}

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client: PrismaClient;

  constructor(@Inject(CONFIG) config: Config) {
    this.client = creerClientPrisma(config.DATABASE_URL_APP);
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
