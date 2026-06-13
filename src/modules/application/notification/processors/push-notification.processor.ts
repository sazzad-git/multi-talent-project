import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import {
  PushNotificationPayload,
  PushNotificationService,
} from '../push/push-notification.service';

@Processor('push-notification-queue')
export class PushNotificationProcessor extends WorkerHost {
  constructor(
    private readonly pushNotificationService: PushNotificationService,
  ) {
    super();
  }

  async process(job: Job<PushNotificationPayload>) {
    if (job.name !== 'sendPushNotification') {
      return;
    }

    if (!job.data.subscriptions?.length) {
      return;
    }

    await this.pushNotificationService.send(job.data);
  }
}