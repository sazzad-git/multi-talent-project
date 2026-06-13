import { BadRequestException, Injectable } from '@nestjs/common';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { Prisma, PrismaClient, ServiceStatus } from '@prisma/client';
import * as fs from 'fs';
import { SojebStorage } from 'src/common/lib/Disk/SojebStorage';
import appConfig from 'src/config/app.config';
import { PrismaService } from 'src/prisma/prisma.service';
import { DiskDeleteFiles } from 'src/common/lib/Disk/deleteFiles';

const prisma = new PrismaClient();

interface ServiceFilterOptions {
  page?: number;
  limit?: number;
  talent?: string | string[];
  category?: string | string[];
  genres?: string | string[];
  sound_type?: string | string[];
  min_price?: number;
  max_price?: number;
  sort_by?: 'best_selling' | 'recommended' | 'new_arrivals' | '';
  seller_type?: string;
  seller_availability?: string;
  seller_speaks?: string;
  delivery_time?: string;
  search?: string;
}

interface DailyReport {
  date: string;
  orderCount: number;
  totalEarnings: number;
}

@Injectable()
export class ServicesService {
  constructor(private prismaService: PrismaService) {}



  async create(
    createServiceDto: CreateServiceDto,
    // audioFiles: Express.Multer.File[],
    // thumbnailFiles: Express.Multer.File[],
  ) {
    // Save file paths
    // const audio_demos = audioFiles.map((f) => f.path);
    // const thumbnails = thumbnailFiles.map((f) => f.path);

    const user = await this.prismaService.user.findUnique({
      where: { id: createServiceDto.user_id },
      select: { type: true },
    });

    if (!user) {
      return {
        success: false,
        message: 'User not found.',
      };
    }

    if (user.type !== 'musician') {
      throw new BadRequestException('Only Musician can create service');
    }

    const { publish } = createServiceDto;
    const status = publish === true ? ServiceStatus.Active : ServiceStatus.Draft;

    const service = await prisma.service.create({
      data: {
        ...createServiceDto,
        status: status,
      } as any,
    });

    if (service.thumbnails?.length) {
      service['thumbnails_url'] = service.thumbnails.map((thumb) => {
        if (!thumb.startsWith('http')) {
          return SojebStorage.url(
            `${appConfig().storageUrl.attachment}${thumb}`,
          );
        }
        return thumb;
      });
    }
    if (service.audio_demos?.length) {
      service['audio_demos_url'] = service.audio_demos.map((demo) => {
        if (!demo.startsWith('http')) {
          return SojebStorage.url(
            `${appConfig().storageUrl.attachment}${demo}`,
          );
        }
        return demo;
      });
    }
    return service;
  }

  async myServices(userId: string) {
    try {
      const servicesWithOrders = await this.prismaService.service.findMany({
        where: {
          user_id: userId,
        },
        orderBy: {
          created_at: 'desc',
        },
        select: {
          id: true,
          title: true,
          thumbnails: true,
          audio_demos: true,
          created_at: true,
          updated_at: true,
          basic_price: true,
          disable: true,
          warn: true,
          standard_price: true,
          premium_price: true,
          total_reviews: true,
          average_rating: true,
          publish: true,
          status: true,
          user: {
            select: {
              id: true,
              username: true,
              avatar: true,
            },
          },

          orders: {
            select: {
              total: true,
              status: true,
              payment_status: true,
            },
          },
        },
      });

      const formattedServices = servicesWithOrders.map((service) => {
        const { orders, ...restOfService } = service;

        const earnings = orders
          .filter(
            (order) =>
              order.status === 'completed' &&
              order.payment_status === 'completed',
          )
          .reduce((sum, order) => sum + order.total, 0);

        const order_count = orders.length;

        // Count only the orders that have the status 'cancelled'.
        const cancelled_order = orders.filter(
          (order) => order.status === 'cancelled',
        ).length;
        const completed_order = orders.filter(
          (order) => order.status === 'completed',
        ).length;

        // Format thumbnail URLs.
        const formattedThumbnails = restOfService.thumbnails?.map((thumb) => {
          if (thumb && !thumb.startsWith('http')) {
            return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
          }
          return thumb;
        });

        // Format audio demo URLs.
        const formattedAudioDemos = restOfService.audio_demos?.map((demo) => {
          if (demo && !demo.startsWith('http')) {
            return SojebStorage.url(appConfig().storageUrl.attachment + demo);
          }
          return demo;
        });

        return {
          ...restOfService,
          thumbnails: formattedThumbnails || [],
          audio_demos: formattedAudioDemos || [],
          earnings: earnings,
          order_count: order_count,
          cancelled_order: cancelled_order,
          completed_order: completed_order,
        };
      });

      return {
        success: true,
        message: 'Services retrieved successfully',
        data: formattedServices,
      };
    } catch (error) {
      console.error("Failed to retrieve user's services:", error);
      return {
        success: false,
        message: 'An error occurred while fetching the services.',
      };
    }
  }

  // My Service by filter
  async updateServiceStatus(
    serviceId: string,
    userId: string,
    newStatus: ServiceStatus,
  ) {
    try {
      const data: Prisma.ServiceUpdateInput = {
        status: newStatus,
      };

      if(newStatus === ServiceStatus.Paused){
        data.publish = false;
      }else if(newStatus === ServiceStatus.Active || newStatus === ServiceStatus.Draft || newStatus === ServiceStatus.Under_Review){
        data.publish = true;
      }

      const updateResult = await this.prismaService.service.update({
        where: {
          id: serviceId,
          user_id: userId,
        },
        data,
        select: {
          status: true,
        },
      });

      return {
        success: true,
        message: 'Service has been updated successfully.',
        data: updateResult,
      };
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while updating the service.',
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

      const orders = await this.prismaService.order.findMany({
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

  // user service total states by userId
  async getAllServiceStats(userId: string) {
    try {
      const completedOrders = await this.prismaService.order.findMany({
        where: {
          service_owner_id: userId,
          status: 'completed',
        },
        select: {
          total: true,
          calculated_delivery_date: true,
          order_completed_date: true,
        },
      });

      const activeServicesCount = await this.prismaService.service.count({
        where: {
          user_id: userId,
          status: 'Active',
          disable: false,
        },
      });

      const totalCompletedOrders = completedOrders.length;

      const totalEarnings = completedOrders.reduce(
        (sum, order) => sum + order.total,
        0,
      );

      const averageEarningsPerOrder =
        totalCompletedOrders > 0 ? totalEarnings / totalCompletedOrders : 0;

      const onTimeDeliveries = completedOrders.filter((order) => {
        if (order.order_completed_date && order.calculated_delivery_date) {
          return order.order_completed_date <= order.calculated_delivery_date;
        }
        return false;
      }).length;

      const onTimeDeliveryPercentage =
        totalCompletedOrders > 0
          ? (onTimeDeliveries / totalCompletedOrders) * 100
          : 0;

      return {
        success: true,
        message: 'User service stats fetched successfully.',
        data: {
          totalEarnings: totalEarnings,
          totalCompletedOrders: totalCompletedOrders,
          averageEarningsPerOrder: averageEarningsPerOrder,
          onTimeDeliveryPercentage: parseFloat(
            onTimeDeliveryPercentage.toFixed(2),
          ),
          activeServicesCount: activeServicesCount,
        },
      };
    } catch (error) {
      console.error(`Failed to fetch service stats for user ${userId}:`, error);
      return {
        success: false,
        message: 'An error occurred while fetching all service stats.',
      };
    }
  }

  private ensureArray(
    value: string | string[] | undefined,
  ): string[] | undefined {
    if (Array.isArray(value)) {
      const filtered = value
        .filter((s) => typeof s === 'string' && s.trim() !== '')
        .map((s) => s.trim());
      return filtered.length > 0 ? filtered : undefined;
    }
    if (typeof value === 'string' && value.trim() !== '') {
      return [value.trim()];
    }
    return undefined;
  }

  private buildInFilter(fieldValues: string[], fieldName: string) {
    if (!fieldValues || fieldValues.length === 0) return {};

    if (fieldName === 'genres') {
      const genreSearchConditions = [];

      fieldValues.forEach((value) => {
        genreSearchConditions.push({
          OR: [
            { genres: { equals: value, mode: 'insensitive' } },

            { genres: { startsWith: `${value},`, mode: 'insensitive' } },

            { genres: { contains: `,${value},`, mode: 'insensitive' } },

            { genres: { endsWith: `,${value}`, mode: 'insensitive' } },

            { genres: { contains: ` ${value} `, mode: 'insensitive' } },

            { genres: { contains: ` ,${value}`, mode: 'insensitive' } },
          ],
        });
      });

      // The main OR block combines all genre values
      return {
        OR: genreSearchConditions,
      };
    }
    return {
      OR: fieldValues.map((value) => ({
        [fieldName]: {
          equals: value,
          mode: 'insensitive',
        },
      })),
    };
  }

  private buildSellerTypeFilter(seller_type: string) {
    if (seller_type === 'new_arrivals') {
      return {
        average_rating: { lt: appConfig().app.rising_talent_rating },
        order_completed: { lt: appConfig().app.rising_talent_orders },
        total_earnings: { lt: appConfig().app.rising_talent_earnings },
      };
    } else if (seller_type === 'rising_talent') {
      return {
        AND: [
          { average_rating: { gte: appConfig().app.rising_talent_rating } },
          { order_completed: { gte: appConfig().app.rising_talent_orders } },
          { total_earnings: { gte: appConfig().app.rising_talent_earnings } },
          {
            OR: [
              { average_rating: { lt: appConfig().app.top_rated_rating } },
              { order_completed: { lt: appConfig().app.top_rated_orders } },
              { total_earnings: { lt: appConfig().app.top_rated_earnings } },
            ],
          },
        ],
      };
    } else if (seller_type === 'top_rated') {
      return {
        average_rating: { gte: appConfig().app.top_rated_rating },
        order_completed: { gte: appConfig().app.top_rated_orders },
        total_earnings: { gte: appConfig().app.top_rated_earnings },
      };
    } else if (
      seller_type === 'new_arrivals,rising_talent' ||
      seller_type === 'rising_talent,new_arrivals'
    ) {
      return {
        average_rating: { lt: appConfig().app.top_rated_earnings },
        order_completed: { lt: appConfig().app.top_rated_orders },
        total_earnings: { lt: appConfig().app.top_rated_earnings },
      };
    } else if (
      seller_type === 'rising_talent,top_rated' ||
      seller_type === 'top_rated,rising_talent'
    ) {
      return {
        average_rating: { gte: appConfig().app.rising_talent_rating },
        order_completed: { gte: appConfig().app.rising_talent_orders },
        total_earnings: { gte: appConfig().app.rising_talent_earnings },
      };
    } else if (
      seller_type === 'new_arrivals,top_rated' ||
      seller_type === 'top_rated,new_arrivals'
    ) {
      // here less then rising talent or greater then rising talent
      return {
        OR: [
          {
            AND: [
              { average_rating: { lt: appConfig().app.rising_talent_rating } },
              { order_completed: { lt: appConfig().app.rising_talent_orders } },
              {
                total_earnings: { lt: appConfig().app.rising_talent_earnings },
              },
            ],
          },
        ],
      };
    } else {
      return {};
    }
  }

  // build seller availability filter
  private buildSellerAvailabilityFilter(seller_availability: string) {
    if (seller_availability === 'online') {
      return { availability: 'online' };
    }

    return {};
  }

  // build seller speaks filter insensitive
  private buildSellerSpeaksFilter(seller_speaks: string) {
    if (seller_speaks && seller_speaks !== '') {
      return {
        language: {
          hasSome: seller_speaks.split(',').map((lang) => lang.trim()),
        },
      };
    }
    return {};
  }

  // build delivery time filter
  private buildDeliveryTimeFilter(delivery_time: string) {
    if (delivery_time && delivery_time !== '') {
      return {
        OR: [
          { basic_delivery_time: delivery_time },
          { standard_delivery_time: delivery_time },
          { premium_delivery_time: delivery_time },
        ],
      };
    }
    return {};
  }

  private buildSearchFilter(search: string): Prisma.ServiceWhereInput {
    if (search && search.trim() !== '') {
      return {
        OR: [
          {
            title: {
              contains: search.trim(),
              mode: Prisma.QueryMode.insensitive,
            },
          },
          {
            description: {
              contains: search.trim(),
              mode: Prisma.QueryMode.insensitive,
            },
          },
          {
            basic_description: {
              contains: search.trim(),
              mode: Prisma.QueryMode.insensitive,
            },
          },
          {
            standard_description: {
              contains: search.trim(),
              mode: Prisma.QueryMode.insensitive,
            },
          },
          {
            premium_description: {
              contains: search.trim(),
              mode: Prisma.QueryMode.insensitive,
            },
          },
        ],
      };
    }
    return {};
  }

  async findAll(options: ServiceFilterOptions = {}) {
    const {
      page = 1,
      limit = 10,
      talent,
      category,
      genres,
      sound_type,
      min_price,
      max_price,
      sort_by,
      seller_type,
      seller_availability,
      seller_speaks,
      delivery_time,
      search,
    } = options;

    // Process array inputs (keeping original case)
    const talents = this.ensureArray(talent);
    const categories = this.ensureArray(category);
    const soundTypes = this.ensureArray(sound_type);
    const genreList = this.ensureArray(genres);

    // Build price filter (AND logic)
    const hasMinPrice = min_price !== undefined && !isNaN(min_price);
    const hasMaxPrice = max_price !== undefined && !isNaN(max_price);
    const priceFilter =
      hasMinPrice || hasMaxPrice
        ? {
            OR: [
              {
                basic_price: {
                  gte: hasMinPrice ? min_price : undefined,
                  lte: hasMaxPrice ? max_price : undefined,
                },
              },
              {
                standard_price: {
                  gte: hasMinPrice ? min_price : undefined,
                  lte: hasMaxPrice ? max_price : undefined,
                },
              },
              {
                premium_price: {
                  gte: hasMinPrice ? min_price : undefined,
                  lte: hasMaxPrice ? max_price : undefined,
                },
              },
            ],
          }
        : {};

    const filterConditions = [];

    // Add each field's OR filter to the main list of conditions
    if (talents) {
      filterConditions.push(this.buildInFilter(talents, 'talent'));
    }
    if (categories) {
      filterConditions.push(this.buildInFilter(categories, 'category'));
    }
    if (soundTypes) {
      filterConditions.push(this.buildInFilter(soundTypes, 'sound_type'));
    }
    if (genreList) {
      filterConditions.push(this.buildInFilter(genreList, 'genres'));
    }

    const combinedOrFilter =
      filterConditions.length > 0 ? { OR: filterConditions } : {};

    const userFilter = {
      ...this.buildSellerTypeFilter(seller_type),
      ...this.buildSellerAvailabilityFilter(seller_availability),
      ...this.buildSellerSpeaksFilter(seller_speaks),
    };

    let where: Prisma.ServiceWhereInput = {
      ...combinedOrFilter,
      ...priceFilter,
      ...(Object.keys(userFilter).length > 0 ? { user: userFilter } : {}),
      ...this.buildDeliveryTimeFilter(delivery_time),
      ...this.buildSearchFilter(search),
      disable: false,
      publish: true,
    };

    const orderBy: any = {};

    if (sort_by === 'best_selling') {
      orderBy.total_earnings = 'desc';
    } else if (sort_by === 'new_arrivals') {
      orderBy.created_at = 'desc';
    } else {
      orderBy.created_at = 'desc';
    }

    const data = await this.prismaService.service.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        title: true,
        thumbnails: true,
        audio_demos: true,
        created_at: true,
        updated_at: true,
        basic_price: true,
        standard_price: true,
        premium_price: true,
        total_reviews: true,
        average_rating: true,
        publish: true,
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            availability: true,
            online_status: true,
            language: true,
            order_completed: true,
            total_earnings: true,
            total_reviews: true,
            average_rating: true,
            unavailability: true,
          },
        },
      },
    });

    const total = await prisma.service.count({ where });

    // Original data transformation logic (Mapping URLs)
    data.forEach((service: any) => {
      if (service.thumbnails?.length) {
        service.thumbnails = service.thumbnails.map((thumb: string) => {
          if (!thumb.startsWith('http')) {
            return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
          }
          return thumb;
        });
      }
      if (service.audio_demos?.length) {
        service.audio_demos = service.audio_demos.map((demo: string) => {
          if (!demo.startsWith('http')) {
            return SojebStorage.url(appConfig().storageUrl.attachment + demo);
          }
          return demo;
        });
      }
      if (service.user && service.user.avatar) {
        const avatar = service.user.avatar;
        if (!avatar.startsWith('http')) {
          service.user.avatar = SojebStorage.url(
            appConfig().storageUrl.avatar  + avatar,
          );
        }
      }
    });

    return {
      success: true,
      message: 'Services retrieved successfully',
      data,
      pagination: {
        currentPage: page,
        limit,
        totalServices: total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    };
  }

  // count of user type new arrivals, top rated, rising talent
  // min and max price of services
  async getServicesMetadata() {
    // i want group by user type counter based on average rating, order completed, total earnings

    const [newArrivalsCount, risingTalentCount, topRatedCount] =
      await Promise.all([
        // New Arrivals: below rising talent thresholds
        prisma.user.count({
          where: {
            average_rating: { lt: appConfig().app.rising_talent_rating },
            order_completed: { lt: appConfig().app.rising_talent_orders },
            total_earnings: { lt: appConfig().app.rising_talent_earnings },
          },
        }),
        // Rising Talent: meets rising talent thresholds but not top rated
        prisma.user.count({
          where: {
            AND: [
              { average_rating: { gte: appConfig().app.rising_talent_rating } },
              {
                order_completed: { gte: appConfig().app.rising_talent_orders },
              },
              {
                total_earnings: { gte: appConfig().app.rising_talent_earnings },
              },
              {
                OR: [
                  { average_rating: { lt: appConfig().app.top_rated_rating } },
                  { order_completed: { lt: appConfig().app.top_rated_orders } },
                  {
                    total_earnings: { lt: appConfig().app.top_rated_earnings },
                  },
                ],
              },
            ],
          },
        }),
        // Top Rated: meets top rated thresholds
        prisma.user.count({
          where: {
            average_rating: { gte: appConfig().app.top_rated_rating },
            order_completed: { gte: appConfig().app.top_rated_orders },
            total_earnings: { gte: appConfig().app.top_rated_earnings },
          },
        }),
      ]);

    // min and max price of services aggregate
    const [minPrice, maxPrice] = await Promise.all([
      prisma.service.aggregate({
        where: {
          status: ServiceStatus.Active,
        },
        _min: { basic_price: true, standard_price: true, premium_price: true },
      }),
      prisma.service.aggregate({
        where: {
          status: ServiceStatus.Active,
        },
        _max: { basic_price: true, standard_price: true, premium_price: true },
      }),
    ]);

    const minValue = Math.min(
      minPrice._min.basic_price,
      minPrice._min.standard_price,
      minPrice._min.premium_price,
    );
    const maxValue = Math.max(
      maxPrice._max?.basic_price,
      maxPrice._max?.standard_price,
      maxPrice._max?.premium_price,
    );

    return {
      message: 'Services metadata retrieved successfully',
      data: {
        sellerTypeCount: {
          newArrivalsCount,
          risingTalentCount,
          topRatedCount,
        },
        priceRange: { min: minValue, max: maxValue },
      },
    };
  }

  async findOne(id: string, user_id?: string) {
    const where = user_id
      ? { id  }
      : { id, publish: true, disable: false };
    // i need the count of favorite services for the service
    const service = await this.prismaService.service.findUnique({
      where,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            avatar: true,
            skils: true,
            order_completed: true,
            average_rating: true,
            total_reviews: true,
            total_earnings: true,
            availability: true,
            online_status: true,
            unavailability: true,
          },
        },
        _count: {
          select: {
            favorited_by: true,
          },
        },
      },
    });

    if (!service) {
      throw new BadRequestException('Service not found');
    }

    if((service.publish === false || service.disable === true) && service.user_id !== user_id){
      throw new BadRequestException('Service not found');
    }

    if (service.thumbnails?.length) {
      service['thumbnails_filenames'] = [...service.thumbnails];
      service.thumbnails = service.thumbnails.map((thumb) => {
        if (!thumb.startsWith('http')) {
          return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
        }
        return thumb;
      });
    }
    if (service.audio_demos?.length) {
      service['audio_demos_filenames'] = [...service.audio_demos];
      service.audio_demos = service.audio_demos.map((demo) => {
        if (!demo.startsWith('http')) {
          return SojebStorage.url(appConfig().storageUrl.attachment + demo);
        }
        return demo;
      });
    }

    if (service.user.avatar?.length) {
      if (!service.user.avatar.startsWith('http')) {
        service.user.avatar = SojebStorage.url(
          `${appConfig().storageUrl.avatar}/${service.user.avatar}`,
        );
      }
    }

    return {
      success: true,
      message: 'Service retrieved successfully',
      data: service,
    };
  }

  async update(id: string, updateServiceDto: UpdateServiceDto, userId: string) {
    const serviceExists = await prisma.service.findUnique({
      where: { id, user_id: userId },
    });

    if (!serviceExists) {
      throw new BadRequestException('Service not found');
    }

    if (serviceExists.disable) {
      throw new BadRequestException('Service is disabled');
    }
    // Delete specified images from storage
    if (updateServiceDto?.delete_files?.length > 0) {
      // find what are the name existing in database with the service
      const imagesToDelete =
        serviceExists.thumbnails?.filter((thumb) =>
          updateServiceDto.delete_files.includes(thumb),
        ) || [];
      const audiosToDelete =
        serviceExists.audio_demos?.filter((demo) =>
          updateServiceDto.delete_files.includes(demo),
        ) || [];
      // imagesLength and audiosLenth with all operation
      const imagesLength =
        (serviceExists?.thumbnails?.length || 0) +
        (updateServiceDto?.thumbnails?.length || 0) -
        imagesToDelete.length;
      const audiosLength =
        (serviceExists?.audio_demos?.length || 0) +
        (updateServiceDto?.audio_demos?.length || 0) -
        audiosToDelete.length;

      if (imagesLength !== audiosLength) {
        if (updateServiceDto?.thumbnails)
          DiskDeleteFiles.deleteFromAttachments(...updateServiceDto.thumbnails);
        if (updateServiceDto?.audio_demos)
          DiskDeleteFiles.deleteFromAttachments(
            ...updateServiceDto.audio_demos,
          );
        throw new BadRequestException(
          'If you want to delete files, please make sure you are deleting both image and audio files correctly.',
        );
      }

      // DiskDeleteFiles.deleteFromAttachments(...imagesToDelete);
      // DiskDeleteFiles.deleteFromAttachments(...audiosToDelete);
      imagesToDelete.forEach((key) => {
        SojebStorage.delete(key)
      })

      audiosToDelete.forEach((key) => {
        SojebStorage.delete(key)
      });

      // Remove deleted images from the update DTO to avoid overwriting
      const thumbnails = serviceExists.thumbnails?.filter(
        (thumb) => !updateServiceDto.delete_files.includes(thumb),
      );
      const audio_demos = serviceExists.audio_demos?.filter(
        (demo) => !updateServiceDto.delete_files.includes(demo),
      );

      updateServiceDto.thumbnails = [
        ...(updateServiceDto?.thumbnails || []),
        ...(thumbnails || []),
      ];
      updateServiceDto.audio_demos = [
        ...(updateServiceDto?.audio_demos || []),
        ...(audio_demos || []),
      ];
    }

    delete updateServiceDto.delete_files;

    // update status based on publish true/false
    if(updateServiceDto.publish === true){
      updateServiceDto['status'] = ServiceStatus.Active
    }else if(updateServiceDto.publish === false){
      updateServiceDto['status'] = ServiceStatus.Draft
    }

    const service = await prisma.service.update({
      where: { id },
      data: {
        ...updateServiceDto,
      } as any,
    });

    if (service.thumbnails?.length) {
      service['thumbnails_url'] = service.thumbnails.map((thumb) => {
        if (!thumb.startsWith('http')) {
          return SojebStorage.url(
            appConfig().storageUrl.attachment+thumb,
          );
        }
        return thumb;
      });
    }
    if (service.audio_demos?.length) {
      service['audio_demos_urls'] = service.audio_demos.map((demo) => {
        if (!demo.startsWith('http')) {
          return SojebStorage.url(
            appConfig().storageUrl.attachment + demo,
          );
        }
        return demo;
      });
    }
    return {
      message: 'Service updated successfully',
      data: service,
    };
  }

  async remove(id: string, userId: string) {
    const service = await prisma.service.findUnique({
      where: { id, user_id: userId },
    });
    if (!service) {
      throw new BadRequestException('Service not found');
    }
    await prisma.service.delete({
      where: { id },
    });

    // delete images and audio files from storage if needed
    service.thumbnails?.forEach((thumb) => {
      if (thumb.startsWith('http')) return; // skip external URLs
      // const filePath = thumb.replace(`${process.env.APP_URL}/`, '');
      // fs.unlink(thumb, (err) => {
      //   if (err) console.error('Error deleting thumbnail:', err);
      // });
      SojebStorage.delete(appConfig().storageUrl.attachment + thumb)
    });
    service.audio_demos?.forEach((demo) => {
      if (demo.startsWith('http')) return; // skip external URLs
      // const filePath = demo.replace(`${process.env.APP_URL}/`, '');
      // fs.unlink(demo, (err) => {
      //   if (err) console.error('Error deleting audio demo:', err);
      // });
      SojebStorage.delete(appConfig().storageUrl.attachment + demo)
    });

    return { message: 'Service deleted successfully' };
  }

  // get seller public skils
  async getSellerSkils(id: string) {
    try {
      const sellerSkils = await this.prismaService.user.findUnique({
        where: { id: id },
        select: {
          id: true,
          skils: true,
        },
      });

      return {
        success: true,
        message: 'Get seller skils successfully',
        data: sellerSkils,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fatch seller skils',
      };
    }
  }

  // get all rising talents with pagination
  // 🏆 Rising Talent
  //       => To become a Rising Talent, you must
  //       => Maintain a rating of 4.5 or higher
  //       => Complete at least 20 orders
  //       => Earn at least $250
  async getRisingTalentsUsers(page: number, limit: number) {
    const where = {
      average_rating: { gte: appConfig().app.rising_talent_rating },
      order_completed: { gte: appConfig().app.rising_talent_orders },
      total_earnings: { gte: appConfig().app.rising_talent_earnings },
    };
    const risingTalents = await this.prismaService.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        first_name: true,
        last_name: true,
        username: true,
        avatar: true,
        average_rating: true,
        order_completed: true,
        total_earnings: true,
        total_reviews: true,
      },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [
        { average_rating: 'desc' },
        { order_completed: 'desc' },
        { total_earnings: 'desc' },
      ],
    });
    const totalRisingTalents = await this.prismaService.user.count({
      where,
    });

    return {
      success: true,
      message: 'Get all rising talents successfully',
      data: {
        risingTalents,
        pagination: {
          currentPage: page,
          limit,
          total: totalRisingTalents,
          totalPages: Math.ceil(totalRisingTalents / limit),
          hasNextPage: page * limit < totalRisingTalents,
          hasPrevPage: page > 1,
        },
      },
    };
  }

  // 👑 Top Rated
  // => To earn Top Rated status, you must
  // => Maintain a rating of 4.8 or higher
  // => Complete 40 orders
  // => Reach $400+ in earnings
  async getTopRatedUsers(page: number, limit: number) {
    const where = {
      average_rating: { gte: appConfig().app.top_rated_rating },
      order_completed: { gte: appConfig().app.top_rated_orders },
      total_earnings: { gte: appConfig().app.top_rated_earnings },
    };
    const topRated = await this.prismaService.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        first_name: true,
        last_name: true,
        username: true,
        avatar: true,
        average_rating: true,
        order_completed: true,
        total_earnings: true,
        total_reviews: true,
      },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [
        { average_rating: 'desc' },
        { order_completed: 'desc' },
        { total_earnings: 'desc' },
      ],
    });
    const totalTopRated = await this.prismaService.user.count({
      where,
    });
    return {
      success: true,
      message: 'Get all top rated successfully',
      data: {
        topRated,
        pagination: {
          currentPage: page,
          limit,
          total: totalTopRated,
          totalPages: Math.ceil(totalTopRated / limit),
          hasNextPage: page * limit < totalTopRated,
          hasPrevPage: page > 1,
        },
      },
    };
  }

  // you may looking for services section
  async youMayLookingForServices(limit: number) {
    const youMayLookingForServices = await this.prismaService.service.findMany({
      where: {
        publish: true,
        disable: false,
      },
      take: limit,
      select: {
        id: true,
        title: true,
        thumbnails: true,
        audio_demos: true,
        created_at: true,
        updated_at: true,
        average_rating: true,
        total_reviews: true,
        total_earnings: true,
        user: {
          select: {
            id: true,
            name: true,
            first_name: true,
            last_name: true,
            username: true,
            avatar: true,
            average_rating: true,
            total_reviews: true,
            total_earnings: true,
            availability: true,
            online_status: true,
            unavailability: true,
          },
        },
      },
      orderBy: [{ average_rating: 'asc' }],
    });

    youMayLookingForServices.forEach((service) => {
      if (service.thumbnails?.length) {
        service['thumbnails_urls'] = service.thumbnails.map((thumb) => {
          if (!thumb.startsWith('http')) {
            return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
          }
          return thumb;
        });
      } else {
        service['thumbnails_urls'] = [];
      }
      if (service.audio_demos?.length) {
        service['audio_demos_urls'] = service.audio_demos.map((demo) => {
          if (!demo.startsWith('http')) {
            return SojebStorage.url(appConfig().storageUrl.attachment + demo);
          }
          return demo;
        });
      } else {
        service['audio_demos_urls'] = [];
      }
      if (service.user.avatar) {
        if (!service.user.avatar.startsWith('http')) {
          service['user_avatar_url'] = SojebStorage.url(
            appConfig().storageUrl.avatar + service.user.avatar,
          );
        }
      } else {
        service['user_avatar_url'] = null;
      }
    });
    return {
      success: true,
      message: 'Get all you may looking for services successfully',
      data: youMayLookingForServices,
    };
  }

  // get services by tags by random order but highest rating there can be limit but max 20
  async getServicesByTags(tags: string[], limit: number) {
    if (limit > 20) {
      throw new BadRequestException('Limit must be less than or equal to 20');
    }
    if (!tags || tags?.length === 0) {
      throw new BadRequestException('Tags are required');
    }
    const total = await this.prismaService.service.count({
      where: {
        publish: true,
        tags: { hasSome: tags },
      },
    });

    const skip = Math.max(0, Math.floor(Math.random() * (total - limit)));

    const services = await this.prismaService.service.findMany({
      where: {
        tags: { hasSome: tags },
        publish: true,
        disable: false,
      },
      select: {
        id: true,
        title: true,
        thumbnails: true,
        audio_demos: true,
        created_at: true,
        updated_at: true,
        basic_price: true,
        standard_price: true,
        premium_price: true,
        total_reviews: true,
        average_rating: true,
        publish: true,
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            availability: true,
            online_status: true,
            language: true,
            order_completed: true,
            total_earnings: true,
            total_reviews: true,
            average_rating: true,
            unavailability: true,
          },
        },
      },
      skip,
      take: limit,
      orderBy: [{ average_rating: 'desc' }],
    });

    services.forEach((service: any) => {
      if (service.thumbnails?.length) {
        service['thumbnails_urls'] = service.thumbnails.map((thumb: string) => {
          if (!thumb.startsWith('http')) {
            return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
          }
          return thumb;
        });
      }
      if (service.audio_demos?.length) {
        service['audio_demos_urls'] = service.audio_demos.map(
          (demo: string) => {
            if (!demo.startsWith('http')) {
              return SojebStorage.url(appConfig().storageUrl.attachment + demo);
            }
            return demo;
          },
        );
      }
      if (service.user && service.user.avatar) {
        const avatar = service.user.avatar;
        if (!avatar.startsWith('http')) {
          service['avatar_url'] = SojebStorage.url(
            appConfig().storageUrl.avatar + avatar,
          );
        }
      }
    });

    return {
      success: true,
      message: 'Get all services by tags successfully',
      data: services,
    };
  }

  async sellerAllService(id: string, page: number, limit: number) {
    const where = { user_id: id, publish: true };
    const data = await this.prismaService.service.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        title: true,
        thumbnails: true,
        audio_demos: true,
        created_at: true,
        updated_at: true,
        basic_price: true,
        standard_price: true,
        premium_price: true,
        total_reviews: true,
        disable: true,
        warn: true,
        average_rating: true,
        publish: true,
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            availability: true,
            language: true,
            order_completed: true,
            total_earnings: true,
            average_rating: true,
          },
        },
      },
    });

    const total = await prisma.service.count({ where });

    // Original data transformation logic (Mapping URLs)
    data.forEach((service: any) => {
      if (service.thumbnails?.length) {
        service.thumbnails = service.thumbnails.map((thumb: string) => {
          if (!thumb.startsWith('http')) {
            return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
          }
          return thumb;
        });
      }
      if (service.audio_demos?.length) {
        service.audio_demos = service.audio_demos.map((demo: string) => {
          if (!demo.startsWith('http')) {
            return SojebStorage.url(appConfig().storageUrl.attachment + demo);
          }
          return demo;
        });
      }
      if (service.user && service.user.avatar) {
        const avatar = service.user.avatar;
        if (!avatar.startsWith('http')) {
          service.user.avatar = SojebStorage.url(
            appConfig().storageUrl.avatar + avatar,
          );
        }
      }
    });

    return {
      success: true,
      message: 'Services retrieved successfully',
      data,
      pagination: {
        currentPage: page,
        limit,
        totalServices: total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    };
  }
}
