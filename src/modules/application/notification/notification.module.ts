import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { NotificationService } from './notification.service';
import { NotificationGateway } from './notification.gateway';
import { PushNotificationProcessor } from './processors/push-notification.processor';
import { PushNotificationService } from './push/push-notification.service';
import { NotificationController } from './notification.controller';

@Global()
@Module({
  imports: [
    BullModule.registerQueue({
      name: 'push-notification-queue',
    }),
  ],
  controllers: [NotificationController],
  providers: [
    NotificationGateway,
    NotificationService,
    PushNotificationProcessor,
    PushNotificationService,
  ],
  exports: [NotificationGateway, NotificationService, PushNotificationService],
})
export class NotificationModule {}