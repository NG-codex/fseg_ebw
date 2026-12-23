// Routes « mes notifications » (DA-64) : ouvertes à tout compte connecté, chacun ne voit que les siennes.
import { Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import type { MesNotifications } from '@fseg/contrats';
import { Connecte } from '../comptes/droits.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @Connecte()
  mes(): Promise<MesNotifications> {
    return this.notifications.mes();
  }

  @Get('non-lues')
  @Connecte()
  async nonLues(): Promise<{ nonLues: number }> {
    return { nonLues: await this.notifications.compterNonLues() };
  }

  @Post('tout-lu')
  @Connecte()
  @HttpCode(200)
  toutLu(): Promise<{ nonLues: number }> {
    return this.notifications.toutMarquerLu();
  }

  @Post(':id/lu')
  @Connecte()
  @HttpCode(200)
  lu(@Param('id', ParseUUIDPipe) id: string): Promise<{ nonLues: number }> {
    return this.notifications.marquerLue(id);
  }
}

@Module({ controllers: [NotificationsController], providers: [NotificationsService] })
export class NotificationsModule {}
