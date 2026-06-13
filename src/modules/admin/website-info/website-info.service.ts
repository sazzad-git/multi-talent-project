import { Injectable } from '@nestjs/common';
import { CreateWebsiteInfoDto } from './dto/create-website-info.dto';
import { PrismaService } from '../../../prisma/prisma.service';
import { SojebStorage } from '../../../common/lib/Disk/SojebStorage';
import appConfig from '../../../config/app.config';
import { StringHelper } from '../../../common/helper/string.helper';

@Injectable()
export class WebsiteInfoService {
  constructor(private prisma: PrismaService) {}

  async create(
    createWebsiteInfoDto: CreateWebsiteInfoDto,
    files: {
      logo?: Express.Multer.File;
      favicon?: Express.Multer.File;
    },
  ) {
    try {
      const data: any = {};
      if (createWebsiteInfoDto.name) {
        data.name = createWebsiteInfoDto.name;
      }
      if (createWebsiteInfoDto.phone_number) {
        data.phone_number = createWebsiteInfoDto.phone_number;
      }
      // if (createWebsiteInfoDto.email) {
      //   data.email = createWebsiteInfoDto.email;
      // }
      if (createWebsiteInfoDto.address) {
        data.address = createWebsiteInfoDto.address;
      }
      if (createWebsiteInfoDto.copyright) {
        data.copyright = createWebsiteInfoDto.copyright;
      }
      if (createWebsiteInfoDto.cancellation_policy) {
        data.cancellation_policy = createWebsiteInfoDto.cancellation_policy;
      }
      if (files && files.logo) {
        // delete old logo from storage
        const logo = await this.prisma.websiteInfo.findFirst();
        if (logo) {
          await SojebStorage.delete(
            appConfig().storageUrl.websiteInfo + logo.logo,
          );
        }
        // upload file
        const fileName = `${StringHelper.randomString()}${files.logo.originalname}`;
        await SojebStorage.put(
          appConfig().storageUrl.websiteInfo + fileName,
          files.logo.buffer,
        );
        data.logo = fileName;
      }
      if (files && files.favicon) {
        // delete old favicon from storage
        const favicon = await this.prisma.websiteInfo.findFirst();
        if (favicon) {
          await SojebStorage.delete(
            appConfig().storageUrl.websiteInfo + favicon.favicon,
          );
        }
        // upload file
        const fileName = `${StringHelper.randomString()}${files.favicon.originalname}`;
        await SojebStorage.put(
          appConfig().storageUrl.websiteInfo + fileName,
          files.favicon.buffer,
        );

        data.favicon = fileName;
      }

      // check if website info already exists, then update it, otherwise create new
      const checkWebsiteInfo = await this.prisma.websiteInfo.findFirst();

      if (checkWebsiteInfo) {
        await this.prisma.websiteInfo.update({
          where: { id: checkWebsiteInfo.id },
          data: {
            ...data,
          },
        });
      } else {
        await this.prisma.websiteInfo.create({
          data: {
            ...data,
          },
        });
      }

      const websiteInfo = await this.prisma.websiteInfo.findFirst();

      if (files && files.logo) {
        await this.prisma.websiteInfo.update({
          where: { id: websiteInfo.id },
          data: { logo: files.logo[0].filename },
        });
      }

      if (files && files.favicon) {
        await this.prisma.websiteInfo.update({
          where: { id: websiteInfo.id },
          data: { favicon: files.favicon[0].filename },
        });
      }

      return {
        success: true,
        message: 'Website info updated successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async findAll() {
    try {
      const websiteInfo = await this.prisma.websiteInfo.findFirst({
        select: {
          id: true,
          name: true,
          phone_number: true,
          email: true,
          address: true,
          logo: true,
          favicon: true,
          copyright: true,
          cancellation_policy: true,
        },
      });

      if (websiteInfo.logo) {
        websiteInfo['logo_url'] = SojebStorage.url(
          appConfig().storageUrl.websiteInfo + websiteInfo.logo,
        );
      }

      if (websiteInfo.favicon) {
        websiteInfo['favicon_url'] = SojebStorage.url(
          appConfig().storageUrl.websiteInfo + websiteInfo.favicon,
        );
      }

      return {
        success: true,
        data: websiteInfo,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async getDeviceInfo(id: string) {
    try {
      const activeSessions = await this.prisma.session.findMany({
        where: {
          user_id: id,
        },
        select: {
          id: true,
          device: true,
          ip: true,
          user_agent: true,
          created_at: true,
        },
        orderBy: {
          created_at: 'desc',
        },
      });

      return {
        success: true,
        message: 'Device info retrieved successfully',
        data: activeSessions,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async getDashboardStates() {
    try {
      const [
        totalRevenueResult,
        totalActiveOrders,
        totalMusicians,
        totalArtists,
      ] = await Promise.all([
        this.prisma.order.aggregate({
          _sum: {
            total: true,
          },
          where: {
            status: 'completed',
          },
        }),
        this.prisma.order.count({
          where: {
            status: 'in_progress',
          },
        }),
        this.prisma.user.count({
          where: {
            type: 'musician',
          },
        }),
        this.prisma.user.count({
          where: {
            type: 'artist',
          },
        }),
      ]);

      const totalRevenue = totalRevenueResult._sum.total || 0;
      const totalUsers = totalMusicians + totalArtists;

      return {
        success: true,
        data: {
          total_revenue: totalRevenue,
          total_active_orders: totalActiveOrders,
          total_users: totalUsers,
          total_musicians: totalMusicians,
          total_artists: totalArtists,
        },
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        message: 'An error occurred while fetching the dashboard states.',
      };
    }
  }

  async getAllRevenueGrowth(month?: number) {
    try {
      const whereCondition: any = {
        status: 'completed',
        order_completed_date: {
          not: null,
        },
      };

      if (month) {
        const date = new Date();
        date.setMonth(date.getMonth() - month);
        whereCondition.order_completed_date.gte = date;
      }

      const orders = await this.prisma.order.findMany({
        where: whereCondition,
        select: {
          total: true,
          platform_fee: true,
          order_completed_date: true,
        },
        orderBy: {
          order_completed_date: 'asc',
        },
      });

      const dailyStats: Record<
        string,
        { total_revenue: number; platform_fees: number }
      > = {};

      let overallTotalRevenue = 0;
      let overallPlatformFees = 0;
      let overallCompletedOrders = 0;

      orders.forEach((order) => {
        // Ensure date exists (it should due to where clause)
        if (order.order_completed_date) {
          const date = order.order_completed_date.toISOString().split('T')[0];

          if (!dailyStats[date]) {
            dailyStats[date] = {
              total_revenue: 0,
              platform_fees: 0,
            };
          }

          dailyStats[date].total_revenue += order.total;
          dailyStats[date].platform_fees += order.platform_fee;
        }

        overallTotalRevenue += order.total;
        overallPlatformFees += order.platform_fee;
        overallCompletedOrders += 1;
      });

      const formattedData = Object.keys(dailyStats).map((date) => ({
        date,
        total_revenue: dailyStats[date].total_revenue,
        platform_fees: dailyStats[date].platform_fees,
      }));

      return {
        success: true,
        data: {
          total_revenue: overallTotalRevenue,
          total_platform_fees: overallPlatformFees,
          total_completed_orders: overallCompletedOrders,
          daily_growth: formattedData,
        },
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        message: 'An error occurred while fetching the all revenue growth.',
      };
    }
  }

  async getRecentServicesPostedUsers(take?: number) {
    try {
      const queryOptions: any = {
        distinct: ['user_id'],
        orderBy: {
          created_at: 'desc',
        },
        select: {
          id: true,
          title: true,
          created_at: true,
          user: {
            select: {
              id: true,
              username: true,
              online_status: true,
              avatar: true,
            },
          },
        },
      };

      if (take) {
        queryOptions.take = Number(take);
      }

      const services = await this.prisma.service.findMany(queryOptions);

      return (services as any[]).map((service) => {
        const user = service.user;
        const avatarUrl = user.avatar
          ? SojebStorage.url(`${appConfig().storageUrl.avatar}${user.avatar}`)
          : null;
        return {
          ...user,
          avatar_url: avatarUrl,
          service_id: service.id,
          service_title: service.title,
          service_created_at: service.created_at,
        };
      });
    } catch (error) {
      console.error(error);
      return {
        success: false,
        message:
          'An error occurred while fetching the recent services posted users.',
      };
    }
  }

  async getRecentTransactions(
    page: number = 1,
    limit: number = 10,
    days?: number,
    type?: string,
    status?: string,
    search?: string,
  ) {
    try {
      const whereCondition: any = {};

      if (status) {
        whereCondition.payment_status = status;
      }

      if (search) {
        whereCondition.order_user = {
          username: {
            contains: search,
            mode: 'insensitive',
          },
        };
      }

      if (days) {
        const date = new Date();
        date.setDate(date.getDate() - days);
        whereCondition.created_at = {
          gte: date,
        };
      }

      // Map 'type' filter to 'status'
      if (type) {
        if (type === 'withdrawal') {
          whereCondition.status = 'completed';
        } else if (type === 'order') {
          whereCondition.status = 'in_progress';
        }
      }

      const count = await this.prisma.order.count({
        where: whereCondition,
      });

      const queryOptions: any = {
        where: whereCondition,
        orderBy: {
          created_at: 'desc',
        },
        include: {
          order_user: {
            select: {
              id: true,
              username: true,
            },
          },
        },
        skip: (Number(page) - 1) * Number(limit),
        take: Number(limit),
      };

      const orders = await this.prisma.order.findMany(queryOptions);

      const results = (orders as any[]).map((order) => {
        let transactionType = 'order';
        if (order.status === 'completed') {
          transactionType = 'withdrawal';
        } else if (order.status === 'in_progress') {
          transactionType = 'order';
        }

        const user = order.order_user;

        return {
          id: order.id,
          order_date: order.created_at,
          user_id: user ? user.id : null,
          username: user ? user.username : null,
          status: order.status,
          total_amount: order.total,
          type: transactionType,
        };
      });

      return {
        success: true,
        data: results,
        meta: {
          total: count,
          page: Number(page),
          limit: Number(limit),
          total_page: Math.ceil(count / Number(limit)),
        },
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        message: 'An error occurred while fetching the recent transactions.',
      };
    }
  }
}
