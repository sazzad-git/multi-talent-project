import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { CreateReportedServiceDto } from './dto/create-reported-service.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { MessageGateway } from 'src/modules/chat/message/message.gateway';
import appConfig from '../../../config/app.config';
import { SojebStorage } from 'src/common/lib/Disk/SojebStorage';
import { NotificationAudience } from '../notification/notification.service';
import { NotificationService } from 'src/modules/application/notification/notification.service';
import { NotificationReferenceType, NotificationType } from '@prisma/client';

@Injectable()
export class ReportedServiceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messageGateway: MessageGateway,
    private readonly notificationService: NotificationService,
  ) { }

  async create(
    createReportedServiceDto: CreateReportedServiceDto,
    user_id: string,
  ) {
    const { service_id, description, reason, status } =
      createReportedServiceDto;

    // Check if service exists
    const service = await this.prisma.service.findUnique({
      where: { id: service_id },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    // Check if user already reported this service
    const existingReport = await this.prisma.reportedService.findUnique({
      where: {
        user_id_service_id: {
          user_id,
          service_id,
        },
      },
    });

    if (existingReport) {
      return {
        success: false,
        message: 'You have already reported this service',
      };
    }

    const report = await this.prisma.reportedService.create({
      data: {
        user_id,
        service_id,
        description,
        reason,
        status: status ?? true,
      },
    });

    // Get all admins
    const admins = await this.prisma.user.findMany({
      where: {
        role_users: {
          some: {
            role: {
              name: { in: ['admin', 'su_admin'] },
            },
          },
        },
      },
      select: { id: true },
    });

    // Send notification to all admins
    await Promise.all(
      admins.map(async (admin) => {
        await this.messageGateway.server.to(admin.id).emit('report_service', {
          report,
        });
      })
    );

    await Promise.all(
      admins.map((admin) =>
        this.notificationService.createAndSendNotification({
          receiverId: admin.id,
          audience: NotificationAudience.PROMO,
          notificationType: NotificationType.ADMIN_SERVICE_REPORT_CREATED,
          referenceType: NotificationReferenceType.REPORT,
          referenceId: report.id,
          title: 'New Service Report',
          text: 'A service report was submitted',
          senderId: user_id,
          metadata: {
            report_id: report.id,
            service_id: service.id,
            report_reason: reason,
          },
          emailSubject: 'New service report submitted',
          emailTemplate: 'notification-email',
        }),
      ),
    );

    return {
      success: true,
      message: 'Service reported successfully',
      data: report,
    };
  }

  async findAllReportedServices(
    search?: string,
    page: number = 1,
    limit: number = 10,
  ) {
    try {
      const pageNumber = Math.max(1, Number(page) || 1);
      const limitNumber = Math.max(1, Number(limit) || 10);
      const take = limitNumber;
      const skip = (pageNumber - 1) * limitNumber;
      const whereCondition: any = {};

      if (search && search.trim() !== '') {
        whereCondition.service = {
          title: {
            contains: search,
            mode: 'insensitive',
          },
        };
      }

      const [reports, total] = await this.prisma.$transaction([
        this.prisma.reportedService.findMany({
          where: whereCondition,
          skip,
          take,
          select: {
            service: {
              select: {
                id: true,
                user: {
                  select: {
                    name: true,
                    email: true,
                    avatar: true,
                    username: true,
                    average_rating: true,
                    total_earnings: true,
                    total_reviews: true,
                    order_completed: true,
                    created_at: true,
                  },
                },
                title: true,
                description: true,
                thumbnails: true,
                audio_demos: true,
                basic_price: true,
              },
            },
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                username: true,
                avatar: true,
              },
            },
          },
        }),
        this.prisma.reportedService.count({
          where: whereCondition,
        }),
      ]);

      const formattedReports = reports.map((report) => {
        const service = report.service;
        let formattedService = null;

        if (service) {
          const fullThumbnails =
            service.thumbnails?.map((thumbnail) => {
              const filePath = `${appConfig().storageUrl.attachment}${thumbnail}`;
              return SojebStorage.url(filePath);
            }) ?? [];

          const fullAudioDemos =
            service.audio_demos?.map((demo) => {
              const filePath = `${appConfig().storageUrl.attachment}${demo}`;
              return SojebStorage.url(filePath);
            }) ?? [];

          const fullServiceAvatarUrl = service.user?.avatar
            ? SojebStorage.url(
              `${appConfig().storageUrl.avatar}${service.user.avatar}`,
            )
            : null;

          formattedService = {
            ...service,
            user: {
              ...service.user,
              avatar: fullServiceAvatarUrl,
            },
            thumbnails: fullThumbnails,
            audio_demos: fullAudioDemos,
          };
        }

        const fullReporterAvatarUrl = report.user?.avatar
          ? SojebStorage.url(
            `${appConfig().storageUrl.avatar}${report.user.avatar}`,
          )
          : null;

        return {
          ...report,
          user: {
            ...report.user,
            avatar: fullReporterAvatarUrl,
          },
          service: formattedService,
        };
      });

      return {
        success: true,
        data: formattedReports,
        meta: {
          page: pageNumber,
          limit: limitNumber,
          total,
          total_pages: Math.ceil(total / limitNumber),
          previous: pageNumber > 1,
          next: pageNumber < Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
