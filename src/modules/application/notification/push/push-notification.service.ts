import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import appConfig from 'src/config/app.config';
import { PrismaService } from 'src/prisma/prisma.service';
import * as webpush from 'web-push';

export interface WebPushSubscriptionPayload {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushNotificationPayload {
  userId: string;
  subscriptions: WebPushSubscriptionPayload[];
  title: string;
  body: string;
  data?: Record<string, any>;
}

@Injectable()
export class PushNotificationService {
  private readonly logger = new Logger(PushNotificationService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    webpush.setVapidDetails(
     appConfig().webPush.vapidSubject,
     appConfig().webPush.vapidPublicKey,
     appConfig().webPush.vapidPrivateKey, 
    );
  }

  async send(payload: PushNotificationPayload) {
    const notificationPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      data: payload.data ?? {},
    });

    for (const subscription of payload.subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh,
              auth: subscription.auth,
            },
          },
          notificationPayload,
        );

        await this.prisma.userPushSubscription.update({
          where: { id: subscription.id },
          data: {
            last_used_at: new Date(),
            status: 1,
          },
        });
      } catch (error: any) {
        const statusCode = error?.statusCode;

        this.logger.warn(
          `Web push failed for subscription ${subscription.id}. status=${statusCode ?? 'unknown'}`,
        );

        if (statusCode === 404 || statusCode === 410) {
          await this.prisma.userPushSubscription.update({
            where: { id: subscription.id },
            data: {
              status: 0,
            },
          });
        }
      }
    }
  }
}