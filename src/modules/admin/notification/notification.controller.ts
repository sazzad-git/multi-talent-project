import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../common/guard/role/role.enum';
import { Roles } from '../../../common/guard/role/roles.decorator';
import { RolesGuard } from '../../../common/guard/role/roles.guard';
import { JwtAuthGuard } from '../../../modules/auth/guards/jwt-auth.guard';
import { NotificationService } from './notification.service';
import { SendPromotionalNotificationDto } from './dto/send-promotional-notification.dto';

@ApiBearerAuth()
@ApiTags('Admin Notification')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/notification')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) { }

  @Get()
  async getNotifications(
    @Req() req: Request,
    @Query('limit') limit = 20,
    @Query('cursor') cursor?: string,
  ) {
    return await this.notificationService.getNotifications(
      req.user.userId,
      Number(limit),
      cursor,
    );
  }

  @Put(':id/read')
  async markAsRead(@Req() req: Request, @Param('id') id: string) {
    return await this.notificationService.markAsRead(id, req.user.userId);
  }

  @Put('read-all')
  async markAllAsRead(@Req() req: Request) {
    return await this.notificationService.markAllAsRead(req.user.userId);
  }

  @Delete(':id')
  async deleteNotification(@Req() req: Request, @Param('id') id: string) {
    return await this.notificationService.deleteNotification(id, req.user.userId);
  }

  @Delete()
  async deleteAllNotifications(@Req() req: Request) {
    return await this.notificationService.deleteAllNotifications(req.user.userId);
  }

  @Post('promotional')
  async sendPromotional(
    @Req() req: Request,
    @Body() dto: SendPromotionalNotificationDto,
  ) {
    return await this.notificationService.sendPromotional(req.user.userId, dto);
  }
}