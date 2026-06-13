import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import {
  NotificationReferenceType,
  NotificationType,
} from '@prisma/client';
import { Queue } from 'bullmq';
import { NotificationRepository } from 'src/common/repository/notification/notification.repository';
import { MailService } from 'src/mail/mail.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { MessageGateway } from 'src/modules/chat/message/message.gateway';
import appConfig from 'src/config/app.config';

export enum NotificationAudience {
  EARNING = 'earning',
  MESSAGE = 'message',
  ORDER = 'order',
  PROMO = 'promo',
}

interface CreateAndSendNotificationOptions {
  receiverId: string | null;
  audience: NotificationAudience;
  notificationType: NotificationType;
  referenceType: NotificationReferenceType;
  referenceId: string;
  title: string;
  text: string;
  senderId?: string | null;
  metadata?: Record<string, any>;
  emailSubject?: string;
  emailTemplate?: string;
  emailContext?: Record<string, any>;
  pushTitle?: string;
  pushBody?: string;
  pushData?: Record<string, any>;
}

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messageGateway: MessageGateway,
    private readonly mailService: MailService,
    @InjectQueue('push-notification-queue')
    private readonly pushQueue: Queue,
  ) { }

  async createAndSendNotification(options: CreateAndSendNotificationOptions) {
    const notification = await NotificationRepository.createNotification({
      notification_type: options.notificationType,
      reference_type: options.referenceType,
      reference_id: options.referenceId,
      sender_id: options.senderId ?? undefined,
      receiver_id: options.receiverId ?? undefined,
      title: options.title,
      text: options.text,
      metadata: options.metadata,
    });

    if (!options.receiverId) {
      return { notification, delivery: 'stored_only' };
    }

    const receiver = await this.prisma.user.findUnique({
      where: { id: options.receiverId },
      select: {
        id: true,
        email: true,
        online_status: true,
        earning_email: true,
        earning_push: true,
        message_email: true,
        message_push: true,
        order_email: true,
        order_push: true,
        promo_email: true,
        promo_push: true,
      },
    });

    if (!receiver) {
      return { notification, delivery: 'stored_only' };
    }

    const isOnline =
      receiver.online_status === 'online' ||
      this.messageGateway.clients.has(receiver.id);

    if (isOnline) {
      this.messageGateway.emitNotification(receiver.id, {
        notification_type: options.notificationType,
        reference_type: options.referenceType,
        reference_id: options.referenceId,
        title: options.title,
        text: options.text,
        metadata: {
          notification_id: notification.id,
          ...(options.metadata ?? {}),
        },
      });

      return { notification, delivery: 'realtime' };
    }

    const preferences = this.resolvePreferences(receiver, options.audience);
    let emailQueued = false;
    let pushQueued = false;

    if (preferences.emailEnabled && receiver.email) {
      await this.mailService.sendNotificationEmail({
        to: receiver.email,
        subject: options.emailSubject ?? options.title,
        template: options.emailTemplate ?? 'notification-generic',
        context: {
          title: options.title,
          text: options.text,
          ...(options.emailContext ?? {}),
        },
      });
      emailQueued = true;
    }

    if (preferences.pushEnabled) {
      const pushTokens = await this.prisma.userPushSubscription.findMany({
        where: {
          user_id: receiver.id,
          status: 1,
        },
        select: {
          id: true,
          endpoint: true,
          p256dh: true,
          auth: true,
        },
      });

      if (pushTokens.length > 0) {
        await this.pushQueue.add('sendPushNotification', {
          userId: receiver.id,
          subscriptions: pushTokens,
          title: options.pushTitle ?? options.title,
          body: options.pushBody ?? options.text,
          data: {
            notification_id: notification.id,
            notification_type: options.notificationType,
            reference_type: options.referenceType,
            reference_id: options.referenceId,
            ...(options.pushData ?? {}),
          },
        });
        pushQueued = true;
      }
    }

    return {
      notification,
      delivery: {
        emailQueued,
        pushQueued,
      },
    };
  }



  async sendNotification(options: CreateAndSendNotificationOptions) {
    return await this.createAndSendNotification(options);
  }

  private resolvePreferences(
    receiver: {
      earning_email?: boolean | null;
      earning_push?: boolean | null;
      message_email?: boolean | null;
      message_push?: boolean | null;
      order_email?: boolean | null;
      order_push?: boolean | null;
      promo_email?: boolean | null;
      promo_push?: boolean | null;
    },
    audience: NotificationAudience,
  ) {
    switch (audience) {
      case 'earning':
        return {
          emailEnabled: Boolean(receiver.earning_email),
          pushEnabled: Boolean(receiver.earning_push),
        };
      case 'message':
        return {
          emailEnabled: Boolean(receiver.message_email),
          pushEnabled: Boolean(receiver.message_push),
        };
      case 'order':
        return {
          emailEnabled: Boolean(receiver.order_email),
          pushEnabled: Boolean(receiver.order_push),
        };
      case 'promo':
      default:
        return {
          emailEnabled: Boolean(receiver.promo_email),
          pushEnabled: Boolean(receiver.promo_push),
        };
    }
  }

  async getVapidPublicKey() {
    return {
      success: true,
      message: 'VAPID public key retrieved successfully',
      data: {
        vapidPublicKey: appConfig().webPush.vapidPublicKey,
      },
    };
  }

  async subscribePush(
    userId: string,
    subscription: {
      endpoint: string;
      expirationTime?: number | null;
      keys: {
        p256dh: string;
        auth: string;
      };
    },
    deviceId?: string,
  ) {
    return await this.prisma.userPushSubscription.upsert({
      where: {
        endpoint: subscription.endpoint,
      },
      update: {
        user_id: userId,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        expiration_time: subscription.expirationTime ?? null,
        device_id: deviceId ?? null,
        user_agent: undefined,
        status: 1,
        last_used_at: new Date(),
      },
      create: {
        user_id: userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        expiration_time: subscription.expirationTime ?? null,
        device_id: deviceId ?? null,
        status: 1,
        last_used_at: new Date(),
      },
    });
  }


  async unsubscribePush(userId: string, endpoint?: string, deviceId?: string) {
    if (endpoint) {
      return await this.prisma.userPushSubscription.updateMany({
        where: {
          user_id: userId,
          endpoint,
        },
        data: {
          status: 0,
        },
      });
    }

    if (deviceId) {
      return await this.prisma.userPushSubscription.updateMany({
        where: {
          user_id: userId,
          device_id: deviceId,
        },
        data: {
          status: 0,
        },
      });
    }

    return await this.prisma.userPushSubscription.updateMany({
      where: {
        user_id: userId,
      },
      data: {
        status: 0,
      },
    });
  }

  async sendPushNotification(params: {
    userId: string;
    title: string;
    body: string;
    data?: Record<string, any>;
  }) {
    const subscriptions = await this.prisma.userPushSubscription.findMany({
      where: {
        user_id: params.userId,
        status: 1,
      },
      select: {
        id: true,
        endpoint: true,
        p256dh: true,
        auth: true,
      },
    });

    if (!subscriptions.length) {
      return { queued: false, reason: 'no_active_subscriptions' };
    }

    await this.pushQueue.add(
      'sendPushNotification',
      {
        userId: params.userId,
        subscriptions,
        title: params.title,
        body: params.body,
        data: params.data ?? {},
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 1000,
        removeOnFail: 1000,
      },
    );

    return { queued: true, subscriptions: subscriptions.length };
  }
}
