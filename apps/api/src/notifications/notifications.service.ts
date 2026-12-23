// « Mes notifications » (DA-64) : celles adressées au compte connecté et celles adressées à un droit F-xx qu'il
// détient par ses profils actifs (invariant 11), sauf celles de ses propres actions. Lecture marquée par compte.
import { Injectable } from '@nestjs/common';
import type { MesNotifications, NotificationVue, TypeNotification } from '@fseg/contrats';
import { contexteCourant } from '../commun/contexte.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const LIMITE = 50;

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly habilitations: HabilitationsService,
  ) {}

  async mes(): Promise<MesNotifications> {
    const { moi, filtre } = this.filtre();
    const lignes = await this.prisma.client.notification.findMany({
      where: filtre,
      orderBy: { creeLe: 'desc' },
      take: LIMITE,
      include: { lectures: { where: { utilisateurId: moi }, select: { id: true } } },
    });
    const notifications: NotificationVue[] = lignes.map((l) => ({
      id: l.id,
      type: l.type as TypeNotification,
      cle: l.cle,
      params: (l.params ?? {}) as Record<string, string | number>,
      lien: l.lien,
      creeLe: l.creeLe.toISOString(),
      lu: l.lectures.length > 0,
    }));
    return { notifications, nonLues: await this.compterNonLues() };
  }

  async compterNonLues(): Promise<number> {
    const { moi, filtre } = this.filtre();
    return this.prisma.client.notification.count({
      where: { AND: [filtre, { lectures: { none: { utilisateurId: moi } } }] },
    });
  }

  // Marquer lue : sans effet si elle l'est déjà ou si elle n'est pas adressée au compte (aucune fuite d'existence).
  async marquerLue(id: string): Promise<{ nonLues: number }> {
    const { moi, filtre } = this.filtre();
    const n = await this.prisma.client.notification.findFirst({
      where: { AND: [filtre, { id }] },
      select: { id: true },
    });
    if (n) {
      await this.prisma.client.notificationLecture.upsert({
        where: { notificationId_utilisateurId: { notificationId: id, utilisateurId: moi } },
        create: { notificationId: id, utilisateurId: moi },
        update: {},
      });
    }
    return { nonLues: await this.compterNonLues() };
  }

  async toutMarquerLu(): Promise<{ nonLues: number }> {
    const { moi, filtre } = this.filtre();
    const ids = await this.prisma.client.notification.findMany({
      where: { AND: [filtre, { lectures: { none: { utilisateurId: moi } } }] },
      select: { id: true },
    });
    if (ids.length)
      await this.prisma.client.notificationLecture.createMany({
        data: ids.map((n) => ({ notificationId: n.id, utilisateurId: moi })),
        skipDuplicates: true,
      });
    return { nonLues: 0 };
  }

  private filtre(): { moi: string; filtre: Prisma.NotificationWhereInput } {
    const ctx = contexteCourant();
    const moi = ctx!.utilisateurId!;
    const droits = this.habilitations.droitsEffectifs(ctx?.profils ?? []);
    const parDroit: Prisma.NotificationWhereInput[] = Object.entries(droits)
      .filter(([, niveaux]) => niveaux.length)
      .map(([fonction, niveaux]) => ({ fonction, niveau: { in: niveaux } }));
    return {
      moi,
      // « Pas les siennes » : une notification sans auteur reste visible (NOT seul exclurait les NULL en SQL).
      filtre: {
        AND: [
          { OR: [{ destinataireId: moi }, ...parDroit] },
          { OR: [{ creeParId: null }, { NOT: { creeParId: moi } }] },
        ],
      },
    };
  }
}
