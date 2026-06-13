import { Injectable } from '@nestjs/common';
import { NotificationReferenceType, NotificationType } from '@prisma/client';
import { NotificationRepository } from 'src/common/repository/notification/notification.repository';
import { NotificationService as AppNotificationService, NotificationAudience } from 'src/modules/application/notification/notification.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { SendPromotionalNotificationDto } from './dto/send-promotional-notification.dto';

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly appNotificationService: AppNotificationService,
  ) { }

  async getNotifications(userId: string, limit = 20, cursor?: string) {
    return await NotificationRepository.findNotifications(userId, { limit, cursor });
  }

  async markAsRead(notificationId: string, userId: string) {
    return await NotificationRepository.markAsRead(notificationId, userId);
  }

  async markAllAsRead(userId: string) {
    return await NotificationRepository.markAllAsRead(userId);
  }

  async sendPromotional(adminId: string, dto: SendPromotionalNotificationDto) {
    const where: any = {};

    if (dto.user_ids?.length) {
      where.id = { in: dto.user_ids };
    }

    if (dto.user_type) {
      where.type = dto.user_type;
    }

    const users = await this.prisma.user.findMany({
      where,
      select: { id: true },
    });

    await Promise.all(
      users.map((user) =>
        this.appNotificationService.createAndSendNotification({
          receiverId: user.id,
          audience: NotificationAudience.PROMO,
          notificationType: NotificationType.PROMOTIONAL_NOTIFICATION,
          referenceType: NotificationReferenceType.PROMOTION,
          referenceId: adminId,
          title: dto.title,
          text: dto.text,
          senderId: adminId,
          metadata: {
            sender_admin_id: adminId,
          },
          emailSubject: dto.title,
          emailTemplate: 'notification-email',
        }),
      ),
    );

    return {
      success: true,
      message: 'Promotional notification sent successfully',
      total: users.length,
    };
  }

  async deleteNotification(notificationId: string, userId: string) {
    return await NotificationRepository.deleteNotification(notificationId, userId);
  }

  async deleteAllNotifications(userId: string) {
    return await NotificationRepository.deleteAllNotifications(userId);
  }

  
}
