import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    Post,
    Put,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { NotificationRepository } from 'src/common/repository/notification/notification.repository';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { NotificationService } from './notification.service';
import { SubscribePushDto } from './dto/subscribe-push.dto';
import { UnsubscribePushDto } from './dto/unsubscribe-push.dto';

@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationController {
    constructor(
        private readonly notificationService: NotificationService,
    ) { }

    @Get('/vapid-public-key')
    async getVapidPublicKey() {
        return await this.notificationService.getVapidPublicKey();
    }

    @Post('/push/subscribe')
    async subscribePush(@Req() req: Request, @Body() body: SubscribePushDto) {
        return await this.notificationService.subscribePush(
            req.user.userId,
            body.subscription,
            body.deviceId,
        );
    }

    @Delete('/push/unsubscribe')
    async unsubscribePush(@Req() req: Request, @Body() body: UnsubscribePushDto) {
        return await this.notificationService.unsubscribePush(
            req.user.userId,
            body.endpoint,
            body.deviceId,
        );
    }

    @Post('/push/test')
    async sendTestPush(@Req() req: Request) {
        return await this.notificationService.sendPushNotification({
            userId: req.user.userId,
            title: 'Test notification',
            body: 'Your web push setup is working.',
            data: {
                type: 'test',
            },
        });
    }

    @Get()
    async getNotifications(
        @Req() req: Request,
        @Query('limit') limit = 20,
        @Query('cursor') cursor?: string,
    ) {
        return await NotificationRepository.findNotifications(req.user.userId, {
            limit,
            cursor,
        });
    }

    @Put('/:id/read')
    async markAsRead(@Param('id') notificationId: string, @Req() req: Request) {
        return await NotificationRepository.markAsRead(notificationId, req.user.userId);
    }

    @Put('/read-all')
    async markAllAsRead(@Req() req: Request) {
        return await NotificationRepository.markAllAsRead(req.user.userId);
    }

    @Delete('/:id')
    async deleteNotification(@Param('id') notificationId: string, @Req() req: Request) {
        return await NotificationRepository.deleteNotification(
            notificationId,
            req.user.userId,
        );
    }

    @Delete()
    async deleteAllNotifications(@Req() req: Request) {
        return await NotificationRepository.deleteAllNotifications(req.user.userId);
    }
}