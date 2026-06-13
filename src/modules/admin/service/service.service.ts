import { Injectable } from '@nestjs/common';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { PrismaClient } from '@prisma/client';
import { SojebStorage } from 'src/common/lib/Disk/SojebStorage';
import appConfig from 'src/config/app.config';
import { MessageGateway } from 'src/modules/chat/message/message.gateway';
import { NotificationAudience, NotificationService } from 'src/modules/application/notification/notification.service';
import { NotificationReferenceType, NotificationType } from '@prisma/client';
const prisma = new PrismaClient();

interface DailyReport {
  date: string;
  orderCount: number;
  totalEarnings: number;
}

@Injectable()
export class ServiceService {
  constructor(
    private readonly messageGateway: MessageGateway,
    private readonly notificationService: NotificationService
  ) { }
  // Get all services
  async getAllService(
    searchQuery?: string,
    page: number = 1,
    limit: number = 10,
  ) {
    try {
      const take = limit;
      const skip = (page - 1) * limit;
      const whereCondition: any = {};

      if (searchQuery && searchQuery.trim() !== '') {
        whereCondition.OR = [
          {
            title: {
              contains: searchQuery,
              mode: 'insensitive',
            },
          },
          {
            user: {
              username: {
                contains: searchQuery,
                mode: 'insensitive',
              },
            },
          },
        ];
      }

      const [servicesFromDb, total] = await prisma.$transaction([
        prisma.service.findMany({
          where: whereCondition,
          skip,
          take,
          select: {
            id: true,
            user: {
              select: {
                id: true,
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
        }),
        prisma.service.count({
          where: whereCondition,
        }),
      ]);

      const formattedServices = servicesFromDb.map((service) => {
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

        const fullAvatarUrl = service.user.avatar
          ? SojebStorage.url(
            `${appConfig().storageUrl.avatar}${service.user.avatar}`,
          )
          : null;

        return {
          ...service,

          user: {
            ...service.user,
            avatar: fullAvatarUrl,
          },

          thumbnails: fullThumbnails,
          audio_demos: fullAudioDemos,
        };
      });

      return {
        success: true,
        data: formattedServices,
        meta: {
          page,
          limit,
          total,
          total_pages: Math.ceil(total / limit),
          previous: page > 1,
          next: page < Math.ceil(total / limit),
        },
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  //Get one service by id
  async getOneService(id: string) {
    try {
      const service = await prisma.service.update({
        where: { id },
        data: {
          views: {
            increment: 1,
          },
        },
        include: {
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
        },
      });

      if (!service) {
        return {
          success: false,
          message: 'Service not found',
        };
      }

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

      let avatar_url = null;
      if (service.user?.avatar) {
        avatar_url = SojebStorage.url(
          `${appConfig().storageUrl.avatar}${service.user.avatar}`,
        );
      }

      const formattedService = {
        ...service,
        user: {
          ...service.user,
          avatar_url,
        },
        thumbnails: fullThumbnails,
        audio_demos: fullAudioDemos,
      };

      return {
        success: true,
        data: formattedService,
      };
    } catch (error) {
      if (error.code === 'P2025') {
        return {
          success: false,
          message: 'Service not found',
        };
      }
      return {
        success: false,
        message: 'An error occurred while fetching the service.',
      };
    }
  }

  //Get all reviewers
  async getReviewersByService(id: string) {
    try {
      const reviews = await prisma.review.findMany({
        where: {
          service_id: id,
        },

        select: {
          id: true,
          rating: true,
          comment: true,
          created_at: true,

          reviewed_by: {
            select: {
              id: true,
              name: true,
              avatar: true,
              username: true,
              created_at: true,
            },
          },
        },
        orderBy: {
          created_at: 'desc',
        },
      });

      if (!reviews || reviews.length === 0) {
        return {
          success: true,
          message: 'No reviews found for this service.',
          data: [],
        };
      }

      const formattedReviews = reviews.map((review) => {
        let avatar_url = null;
        if (review.reviewed_by?.avatar) {
          avatar_url = SojebStorage.url(
            `${appConfig().storageUrl.avatar}${review.reviewed_by.avatar}`,
          );
        }

        return {
          ...review,
          reviewed_by: {
            ...review.reviewed_by,
            avatar_url,
          },
        };
      });

      return {
        success: true,
        data: formattedReviews,
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        message: 'An error occurred while fetching the reviewers.',
      };
    }
  }

  // Daily earning by userId
  async getDailyCompletionReport(
    userId: string,
    daysAgo: number = 7,
  ): Promise<any> {
    try {
      const today = new Date();
      const endDate = new Date(today);
      endDate.setUTCHours(23, 59, 59, 999);

      const startDate = new Date(today);
      startDate.setUTCDate(startDate.getUTCDate() - (daysAgo - 1));
      startDate.setUTCHours(0, 0, 0, 0);

      const orders = await prisma.order.findMany({
        where: {
          service_owner_id: userId,
          payment_status: 'completed',
          status: 'completed',
          order_completed_date: {
            gte: startDate,
            lte: endDate,
          },
        },
        select: {
          order_completed_date: true,
          total: true,
        },
      });

      const dailyReportsMap = new Map<string, DailyReport>();
      const currentDate = new Date(startDate);

      while (currentDate <= endDate) {
        const dateString = currentDate.toISOString().slice(0, 10);
        dailyReportsMap.set(dateString, {
          date: dateString,
          orderCount: 0,
          totalEarnings: 0,
        });

        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
      }

      for (const order of orders) {
        const orderDateString = order.order_completed_date
          .toISOString()
          .slice(0, 10);
        const report = dailyReportsMap.get(orderDateString);

        if (report) {
          report.orderCount += 1;
          report.totalEarnings += order.total;
        }
      }

      const finalReport = Array.from(dailyReportsMap.values()).sort((a, b) =>
        a.date.localeCompare(b.date),
      );

      return {
        success: true,
        message: `Daily completion and earnings report.`,
        data: finalReport,
      };
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while generating the report.',
      };
    }
  }

  async getMusiciansEarningsStates() {
    try {
      const aggregations = await prisma.wallet.aggregate({
        where: {
          user: {
            type: 'musician',
          },
        },
        _sum: {
          available_for_withdraw: true,
          pending_clearance: true,
          total_withdrawal: true,
          total_earnings: true,
        },
      });

      return {
        success: true,
        message: 'Musicians earnings states.',
        data: {
          available_for_withdraw: aggregations._sum.available_for_withdraw || 0,
          pending_clearance: aggregations._sum.pending_clearance || 0,
          total_withdrawal: aggregations._sum.total_withdrawal || 0,
          total_earnings: aggregations._sum.total_earnings || 0,
        },
      };
    } catch (error) {
      return {
        success: false,
        message:
          'An error occurred while fetching the musicians earnings states.',
      };
    }
  }

  async deleteService(id: string) {
    try {
      const service = await prisma.service.delete({
        where: { id },
      });

      if (!service) {
        return {
          success: false,
          message: 'Service not found',
        };
      }

      return {
        success: true,
        message: 'Service deleted successfully.',
      };
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while deleting the service.',
      };
    }
  }

  async disableService(id: string) {
    try {
      const service = await prisma.service.update({
        where: { id },
        data: {
          disable: true,
        },
        select: {
          id: true,
          user_id: true,
        },
      });

      if (!service) {
        return {
          success: false,
          message: 'Service not found',
        };
      }

      this.messageGateway.server.to(service.user_id).emit('disableService', {
        message: 'Service disabled successfully.',
        data: service,
      });

      await this.notificationService.createAndSendNotification({
        receiverId: service.user_id,
        audience: NotificationAudience.PROMO,
        notificationType: NotificationType.SERVICE_MODERATION_DISABLED,
        referenceType: NotificationReferenceType.SERVICE,
        referenceId: service.id,
        title: 'Service Disabled',
        text: 'Your service has been disabled by admin review',
        metadata: {
          service_id: service.id,
        },
        emailSubject: 'Service disabled',
        emailTemplate: 'notification-email',
      });

      return {
        success: true,
        message: 'Service disabled successfully.',
      };
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while disabling the service.',
      };
    }
  }

  async enableService(id: string) {
    try {
      const service = await prisma.service.update({
        where: { id },
        data: {
          disable: false,
        },
        select: {
          id: true,
          user_id: true,
        },
      });

      if (!service) {
        return {
          success: false,
          message: 'Service not found',
        };
      }

      this.messageGateway.server.to(service.user_id).emit('enableService', {
        message: 'Service enabled successfully.',
        data: service,
      });

      await this.notificationService.createAndSendNotification({
        receiverId: service.user_id,
        audience: NotificationAudience.PROMO,
        notificationType: NotificationType.SERVICE_MODERATION_ENABLED,
        referenceType: NotificationReferenceType.SERVICE,
        referenceId: service.id,
        title: 'Service Enabled',
        text: 'Your service has been enabled by admin',
        metadata: {
          service_id: service.id,
        },
        emailSubject: 'Service enabled',
        emailTemplate: 'notification-email',
      });

      return {
        success: true,
        message: 'Service enabled successfully.',
      };
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while enabling the service.',
      };
    }
  }

  async warnService(id: string) {
    try {
      const service = await prisma.service.update({
        where: { id },
        data: {
          warn: true,
        },
        select: {
          id: true,
          user_id: true,
        },
      });
      console.log(service);
      if (!service) {
        return {
          success: false,
          message: 'Service not found',
        };
      }

      this.messageGateway.server.to(service.user_id).emit('warnService', {
        message: 'Service warned successfully.',
        data: service,
      });

      await this.notificationService.createAndSendNotification({
        receiverId: service.user_id,
        audience: NotificationAudience.PROMO,
        notificationType: NotificationType.SERVICE_MODERATION_WARNED,
        referenceType: NotificationReferenceType.SERVICE,
        referenceId: service.id,
        title: 'Service Warning',
        text: 'Your service has received an admin warning',
        metadata: {
          service_id: service.id,
        },
        emailSubject: 'Service warning',
        emailTemplate: 'notification-email',
      });

      return {
        success: true,
        message: 'Service warned successfully.',
      };
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while warning the service.',
      };
    }
  }

  // Post Extra service by id
  // async postExtraServiceById(id: string) {}
}
