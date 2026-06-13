import { PrismaClient, NotificationType, NotificationReferenceType } from '@prisma/client';

const prisma = new PrismaClient();

export class NotificationRepository {
  /**
   * Create a notification with polymorphic reference
   */
  static async createNotification({
    notification_type,
    reference_type,
    reference_id,
    sender_id,
    receiver_id,
    title,
    text,
    metadata,
  }: {
    notification_type: NotificationType;
    reference_type: NotificationReferenceType;
    reference_id: string;
    sender_id?: string;
    receiver_id?: string;
    title?: string;
    text?: string;
    metadata?: Record<string, any>;
  }) {
    const notification = await prisma.notification.create({
      data: {
        notification_type,
        reference_type,
        reference_id,
        sender_id,
        receiver_id,
        title,
        text,
        metadata,
      },
    });

    return notification;
  }

  /**
   * Get notifications with cursor pagination
   */
  static async findNotifications(
    receiver_id: string,
    {
      limit = 20,
      cursor,
      unreadOnly = false,
    }: { limit?: number; cursor?: string; unreadOnly?: boolean },
  ) {
    const take = Math.min(limit, 100);

    const notifications = await prisma.notification.findMany({
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      where: {
        AND: [
          { receiver_id },
          unreadOnly ? { read_at: null } : {},
        ],
      },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        notification_type: true,
        reference_type: true,
        reference_id: true,
        title: true,
        text: true,
        metadata: true,
        created_at: true,
        read_at: true,
        sender: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    });

    const hasMore = notifications.length > take;
    const rows = hasMore ? notifications.slice(0, take) : notifications;

    return {
      data: rows,
      pagination: {
        cursor: hasMore ? rows[rows.length - 1]?.id : null,
        has_more: hasMore,
        limit: take,
      },
    };
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(id: string, receiver_id: string) {
    return await prisma.notification.update({
      where: { id, receiver_id },
      data: { read_at: new Date() },
      select: { id: true, read_at: true },
    });
  }

  /**
   * Mark all notifications as read
   */
  static async markAllAsRead(receiver_id: string) {
    const result = await prisma.notification.updateMany({
      where: {
        receiver_id,
        read_at: null,
      },
      data: {
        read_at: new Date(),
      },
    });

    return result;
  }


  static async deleteNotification(id: string, receiver_id: string) {
    const notification = await prisma.notification.findFirst({
      where: {
        id,
        receiver_id,
      },
      select: {
        id: true,
      },
    });

    if (!notification) {
      throw new Error('Notification not found');
    }

    return await prisma.notification.delete({
      where: {
        id: notification.id,
      },
    });
  }

  static async deleteAllNotifications(receiver_id: string) {
    return await prisma.notification.deleteMany({
      where: {
        receiver_id,
      },
    });
  }
}
