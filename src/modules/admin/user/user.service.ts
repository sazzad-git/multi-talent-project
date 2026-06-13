import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from '../../../prisma/prisma.service';
import { UserRepository } from '../../../common/repository/user/user.repository';
import appConfig from '../../../config/app.config';
import { SojebStorage } from '../../../common/lib/Disk/SojebStorage';
import { DateHelper } from '../../../common/helper/date.helper';
import { MailService } from '../../../mail/mail.service';
import { NotificationRepository } from '../../../common/repository/notification/notification.repository';
import { MessageGateway } from '../../chat/message/message.gateway';
import { CertificateJsonDto } from 'src/modules/auth/dto/certificate.dto';
import { MemberStatus, OrderStatus, Portfolio, Prisma, NotificationReferenceType, NotificationType  } from '@prisma/client';
// import { UserStatus } from 'aws-sdk/clients/rekognition';
import { NotificationAudience, NotificationService } from 'src/modules/application/notification/notification.service';

@Injectable()
export class UserService {
  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
    private messageGateway: MessageGateway,
    private notificationService: NotificationService,
  ) { }

  async create(createUserDto: CreateUserDto) {
    try {
      const user = await UserRepository.createUser(createUserDto);

      if (user.success) {
        return {
          success: user.success,
          message: user.message,
        };
      } else {
        return {
          success: user.success,
          message: user.message,
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async findAll({
    q,
    type,
    approved,
  }: {
    q?: string;
    type?: string;
    approved?: string;
  }) {
    try {
      const where_condition = {};
      if (q) {
        where_condition['OR'] = [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ];
      }

      if (type) {
        where_condition['type'] = type;
      }

      if (approved) {
        where_condition['approved_at'] =
          approved == 'approved' ? { not: null } : { equals: null };
      }

      const users = await this.prisma.user.findMany({
        where: {
          ...where_condition,
        },
        select: {
          id: true,
          username: true,
          name: true,
          email: true,
          phone_number: true,
          address: true,
          avatar: true,
          type: true,
          approved_at: true,
          created_at: true,
          updated_at: true,
          member_status: true,
        },
      });

      const formattedUsers = users.map((user) => {
        const avatarUrl = user.avatar
          ? SojebStorage.url(appConfig().storageUrl.avatar + user.avatar)
          : null;

        return {
          ...user,
          avatar: avatarUrl,
        };
      });
      return {
        success: true,
        data: formattedUsers,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async findOne(id: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: {
          id: id,
        },
        select: {
          id: true,
          name: true,
          email: true,
          type: true,
          phone_number: true,
          approved_at: true,
          created_at: true,
          updated_at: true,
          avatar: true,
          billing_id: true,
        },
      });

      // add avatar url to user
      if (user.avatar) {
        user['avatar_url'] = SojebStorage.url(
          appConfig().storageUrl.avatar + user.avatar,
        );
      }

      if (!user) {
        return {
          success: false,
          message: 'User not found',
        };
      }

      return {
        success: true,
        data: user,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async approve(id: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: id },
      });
      if (!user) {
        return {
          success: false,
          message: 'User not found',
        };
      }
      await this.prisma.user.update({
        where: { id: id },
        data: { approved_at: DateHelper.now() },
      });
      return {
        success: true,
        message: 'User approved successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async reject(id: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: id },
      });
      if (!user) {
        return {
          success: false,
          message: 'User not found',
        };
      }
      await this.prisma.user.update({
        where: { id: id },
        data: { approved_at: null },
      });
      return {
        success: true,
        message: 'User rejected successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    try {
      const user = await UserRepository.updateUser(id, updateUserDto);

      if (user.success) {
        return {
          success: user.success,
          message: user.message,
        };
      } else {
        return {
          success: user.success,
          message: user.message,
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async remove(id: string) {
    try {
      const user = await UserRepository.deleteUser(id);
      return user;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // Find all Mucician
  async findAllMusician(
    searchQuery?: string,
    page: number = 1,
    limit: number = 12,
  ) {
    try {
      const take = limit;
      const skip = (page - 1) * limit;

      const whereCondition: any = {
        type: 'musician',
      };

      if (searchQuery && searchQuery.trim() !== '') {
        whereCondition.username = {
          contains: searchQuery,
          mode: 'insensitive',
        };
      }

      const [musicianFromDb, total] = await this.prisma.$transaction([
        this.prisma.user.findMany({
          where: whereCondition,
          skip,
          take,
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            avatar: true,
            domain: true,
            country: true,
            average_rating: true,
            total_reviews: true,
            order_completed: true,
            total_earnings: true,
            created_at: true,
            member_status: true,
            _count: {
              select: {
                orders_as_service_owner: true,
              },
            },
          },
        }),
        this.prisma.user.count({
          where: whereCondition,
        }),
      ]);

      const formattedArtists = musicianFromDb.map((musician) => {
        let fullAvatarUrl = null;

        if (musician.avatar) {
          const imagePath = `${appConfig().storageUrl.avatar}${musician.avatar}`;

          fullAvatarUrl = SojebStorage.url(imagePath);
        }

        const { _count, ...rest } = musician;

        return {
          ...rest,
          avatar_url: fullAvatarUrl,
          total_orders: _count.orders_as_service_owner,
        };
      });

      return {
        success: true,
        message: 'Musicians fetched successfully',
        data: formattedArtists,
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
        message: 'An error occurred while fetching musicians.',
      };
    }
  }

  // Get all service by user id
  async findAllServiceById(id: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: {
          id: id,
        },
        select: {
          type: true,
        },
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found.',
        };
      }

      if (user.type !== 'musician') {
        return {
          success: false,
          message: 'An error occurred while fetching services for the user.',
        };
      }

      const servicesFromDb = await this.prisma.service.findMany({
        where: {
          user_id: id,
        },
        select: {
          id: true,
          title: true,
          description: true,
          basic_price: true,
          average_rating: true,
          thumbnails: true,
          audio_demos: true,
        },
      });

      if (servicesFromDb.length === 0) {
        return {
          success: true,
          message: 'This musician has not created any services yet.',
          data: [],
        };
      }

      const formattedServices = servicesFromDb.map((service) => {
        let thumbnails_url = [];
        if (service.thumbnails && service.thumbnails.length > 0) {
          thumbnails_url = service.thumbnails.map((thumbnail) => {
            const filePath = `${appConfig().storageUrl.attachment}${thumbnail}`;
            return SojebStorage.url(filePath);
          });
        }

        let audio_demos_url = [];
        if (service.audio_demos && service.audio_demos.length > 0) {
          audio_demos_url = service.audio_demos.map((demo) => {
            const filePath = `${appConfig().storageUrl.attachment}${demo}`;
            return SojebStorage.url(filePath);
          });
        }

        return {
          ...service,
          thumbnails_url: thumbnails_url,
          audio_demos_url: audio_demos_url,
        };
      });

      return {
        success: true,
        data: formattedServices,
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        message: 'An error occurred while fetching services for the user.',
      };
    }
  }

  //Get User Inf
  async findUserInfo(id: string) {
    try {
      const userInfoFromDb = await this.prisma.user.findUnique({
        where: { id: id, type: 'musician' },
        select: {
          id: true,
          name: true,
          username: true,
          title: true,
          about: true,
          experiences: true,
          instrument: true,
          language: true,
          online_status: true,
          unavailability: true,
          email: true,
          avatar: true,
          availability: true,
          total_earnings: true,
          _count: {
            select: {
              services: true,
              orders_as_service_owner: true,
            },
          },
          order_completed: true,
          created_at: true,
          city: true,
          country: true,
          average_rating: true,
          total_reviews: true,
        },
      });

      if (!userInfoFromDb) {
        return {
          success: false,
          message: 'User not found',
        };
      }

      let fullAvatarUrl = null;

      if (userInfoFromDb.avatar) {
        const imagePath = `${appConfig().storageUrl.avatar}${userInfoFromDb.avatar}`;
        fullAvatarUrl = SojebStorage.url(imagePath);
      }

      const { _count, ...restOfUserInfo } = userInfoFromDb;

      const formattedUserInfo = {
        ...restOfUserInfo,
        avatar_url: fullAvatarUrl,
        services_count: _count.services,
        total_order: _count.orders_as_service_owner,
      };

      return {
        success: true,
        message: 'get user info successfully',
        data: formattedUserInfo,
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // Get all portfolio, certificate, experience details by user id
  async findUserDetails(userId: string) {
    const userDetails = await this.prisma.user.findUnique({
      where: { id: userId, type: 'musician' },
      select: {
        experiences: true,
        portfolios: {
          orderBy: { created_at: 'desc' },
        },
        certificates: true,
      },
    });

    if (!userDetails) {
      return {
        success: false,
        message: 'User not found',
      };
    }

    const formattedPortfolios = userDetails.portfolios.map((p) =>
      this.formatPortfolioUrls(p),
    );

    const certificates =
      (userDetails.certificates as unknown as CertificateJsonDto[]) || [];
    return {
      experiences: userDetails.experiences,
      portfolios: formattedPortfolios,
      certificates: certificates,
    };
  }

  // --- Private helper function for portfolio url ---
  private formatPortfolioUrls(portfolio: Portfolio) {
    const portfolioWithUrls = {
      ...portfolio,
      thumbnail_url: null,
      audio_demo_url: null,
    };

    if (portfolio.thumbnail) {
      const filePath = `${appConfig().storageUrl.portfolio}/${portfolio.thumbnail}`;
      portfolioWithUrls.thumbnail_url = SojebStorage.url(filePath);
    }
    if (portfolio.audio_demo) {
      const filePath = `${appConfig().storageUrl.portfolio}/${portfolio.audio_demo}`;
      portfolioWithUrls.audio_demo_url = SojebStorage.url(filePath);
    }
    return portfolioWithUrls;
  }

  // Get all order details by user id
  async getAllOrderDetails(
    userId: string,
    page: number,
    limit: number,
    status?: OrderStatus,
  ) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { type: true },
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found.',
        };
      }

      if (user.type !== 'musician') {
        return {
          success: false,
          message: 'Access denied. Only musicians can view these orders.',
        };
      }

      // Ensure page and limit are positive integers
      const safePage = Math.max(1, page);
      const safeLimit = Math.max(1, limit);

      const skip = (safePage - 1) * safeLimit;
      const take = safeLimit;

      const where: Prisma.OrderWhereInput = {
        service_owner_id: userId,
        payment_status: "completed",
      };

      if (status) {
        where.status = status;
      }

      // Fetch orders and total count in parallel
      const [ordersFromDb, total] = await this.prisma.$transaction([
        this.prisma.order.findMany({
          where,
          skip,
          take,
          select: {
            id: true,
            package_name: true,
            price: true,
            total: true,
            delivery_time: true,
            status: true,
            created_at: true,
            conversation: {
              select: {
                id: true,
              },
            },
            order_user: {
              select: {
                id: true,
                name: true,
                username: true,
                avatar: true,
              },
            },
            service: {
              select: {
                title: true,
                thumbnails: true,
                average_rating: true,
              },
            },
          },
          orderBy: {
            created_at: 'desc',
          },
        }),
        this.prisma.order.count({
          where,
        }),
      ]);

      // Calculate total pages
      const totalPages = Math.ceil(total / safeLimit);

      // Base meta object
      const meta = {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages,
        nextPage: null,
        previousPage: null,
      };

      if (!ordersFromDb || ordersFromDb.length === 0) {
        return {
          success: true, // Consistency added
          message: 'No orders found for this user.',
          data: [],
          meta,
        };
      }

      // Format the orders with file URLs
      const formattedOrders = ordersFromDb.map((order) => {
        const { order_user, service, ...restOfOrder } = order;

        // Format avatar URL
        let avatar_url = null;
        if (order_user?.avatar) {
          const avatarPath = `${appConfig().storageUrl.avatar}${order_user.avatar}`;
          avatar_url = SojebStorage.url(avatarPath);
        }

        // Format thumbnail URLs
        let thumbnail_urls = [];
        if (service?.thumbnails?.length > 0) {
          thumbnail_urls = service.thumbnails.map((thumb) => {
            const filePath = `${appConfig().storageUrl.attachment}${thumb}`;
            return SojebStorage.url(filePath);
          });
        }

        return {
          ...restOfOrder,
          order_user: {
            ...order_user,
            avatar: avatar_url, // Replace original filename with full URL
          },
          service: {
            ...service,
            thumbnails: thumbnail_urls, // Replace original filenames with full URLs
          },
        };
      });

      // Determine next and previous page numbers
      if (safePage < totalPages) {
        meta.nextPage = safePage + 1;
      }

      if (safePage > 1) {
        meta.previousPage = safePage - 1;
      }

      return {
        success: true,
        data: formattedOrders,
        meta,
      };
    } catch (error) {
      console.error('Failed to get order details:', error);
      // Return a consistent error structure
      return {
        success: false,
        message: 'Failed to get all order details',
        error: error.message,
      };
    }
  }

  // get all order info by user id
  async findAllOrderInfo(userId: string) {
    try {
      const ordersFromDb = await this.prisma.user.findUnique({
        where: { id: userId, type: 'musician' },
        select: {
          id: true,
          active_orders: true,
          late: true,
          delivered: true,
          order_completed: true,
          cancelled: true,
        },
      });

      return ordersFromDb;
    } catch (error) {
      return {
        success: false,
        message: 'Failed to get all order info',
      };
    }
  }

  async findUserReviews(userId: string) {
    try {
      const userWithReviews = await this.prisma.user.findUniqueOrThrow({
        where: { id: userId, type: 'musician' },
        select: {
          id: true,
          total_reviews: true,
          average_rating: true,
          received_reviews: {
            select: {
              id: true,
              created_at: true,
              rating: true,
              comment: true,
              reviewed_by: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                  avatar: true,
                },
              },
            },
          },
        },
      });
      return {
        success: true,
        message: 'get user reviews successfully',
        data: userWithReviews,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get user reviews',
      };
    }
  }

  // Find all Artist
  async findAllArtist(
    searchQuery?: string,
    page: number = 1,
    limit: number = 12,
  ) {
    try {
      const take = limit;
      const skip = (page - 1) * limit;

      const whereCondition: any = {
        type: 'artist',
      };

      if (searchQuery && searchQuery.trim() !== '') {
        whereCondition.username = {
          contains: searchQuery,
          mode: 'insensitive',
        };
      }

      const [artistsFromDb, total] = await this.prisma.$transaction([
        this.prisma.user.findMany({
          where: whereCondition,
          skip,
          take,
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            avatar: true,
            domain: true,
            country: true,
            average_rating: true,
            total_reviews: true,
            order_completed: true,
            created_at: true,
            member_status: true,
          },
        }),
        this.prisma.user.count({
          where: whereCondition,
        }),
      ]);

      const formattedArtists = artistsFromDb.map((artist) => {
        let fullAvatarUrl = null;
        if (artist.avatar) {
          const imagePath = `${appConfig().storageUrl.avatar}${artist.avatar}`;
          fullAvatarUrl = SojebStorage.url(imagePath);
        }
        return {
          ...artist,
          avatar_url: fullAvatarUrl,
        };
      });

      return {
        success: true,
        data: formattedArtists,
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
        message: 'An error occurred while fetching artists.',
      };
    }
  }

  async findArtistInfo(id: string) {
    try {
      const artistInfoFromDb = await this.prisma.user.findUnique({
        where: { id: id, type: 'artist' },
        select: {
          id: true,
          name: true,
          username: true,
          title: true,
          about: true,
          instrument: true,
          language: true,
          email: true,
          avatar: true,
          availability: true,
          buyer_completed_order: true,
          cancelled: true,
          total_spent: true,
          created_at: true,
          city: true,
          country: true,
          buyer_average_rating: true,
          total_reviews: true,
        },
      });
      if (!artistInfoFromDb) {
        return {
          success: false,
          message: 'Artist not found',
        };
      }

      let fullAvatarUrl = null;

      if (artistInfoFromDb.avatar) {
        fullAvatarUrl = SojebStorage.url(
          `${appConfig().storageUrl.avatar}${artistInfoFromDb.avatar}`,
        );
      }

      return {
        success: true,
        message: 'get artist info successfully',
        data: {
          ...artistInfoFromDb,
          avatar_url: fullAvatarUrl,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while fetching artist info.',
      };
    }
  }

  // get all user orders
  async findArtistAllOrders(
    userId: string,
    page: number,
    limit: number,
    status?: OrderStatus,
  ) {
    try {
      // 1. Verify User Role (Artist check)
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { type: true },
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found.',
        };
      }

      if (user.type !== 'artist') {
        return {
          success: false,
          message:
            'Failed to get your order details. Only artists can access this.',
        };
      }

      // 2. Pagination Setup
      const safePage = Math.max(1, page);
      const safeLimit = Math.max(1, limit);
      const skip = (safePage - 1) * safeLimit;
      const take = safeLimit;

      const where: Prisma.OrderWhereInput = {
        order_user_id: userId, // Orders placed BY this artist (acting as a buyer)
        is_requirements_pending: false, // Only show orders that are not pending requirements
      };

      if (status) {
        where.status = status;
      }

      // 3. Fetch Orders and Total Count in Parallel
      const [ordersFromDb, total] = await this.prisma.$transaction([
        this.prisma.order.findMany({
          where,
          skip,
          take,
          select: {
            id: true,
            package_name: true,
            price: true,
            total: true,
            delivery_time: true,
            status: true,
            created_at: true,
            service_owner_id: true,
            conversation: {
              select: {
                id: true,
              },
            },
            service: {
              select: {
                title: true,
                thumbnails: true,
              },
            },
          },
          orderBy: {
            created_at: 'desc',
          },
        }),
        this.prisma.order.count({
          where,
        }),
      ]);

      // 4. Calculate Pagination Meta Data
      const totalPages = Math.ceil(total / safeLimit);
      const meta = {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages,
        nextPage: null,
        previousPage: null,
      };

      if (!ordersFromDb || ordersFromDb.length === 0) {
        return {
          message: 'You have not placed any orders yet.',
          data: [],
          meta,
        };
      }

      // Set next and previous page numbers
      if (safePage < totalPages) {
        meta.nextPage = safePage + 1;
      }
      if (safePage > 1) {
        meta.previousPage = safePage - 1;
      }

      // 5. Format Orders (Fetching Service Owner Info & Creating URLs)
      // Note: We use Promise.all here because we are making async DB calls inside map.
      const formattedOrdersPromises = ordersFromDb.map(async (order) => {
        const { service_owner_id, service, ...restOfOrder } = order;

        // Fetch service owner (seller) details separately
        const service_owner = await this.prisma.user.findUnique({
          where: { id: service_owner_id },
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        });

        // Format avatar URL
        let avatar_url = null;
        if (service_owner?.avatar) {
          avatar_url = SojebStorage.url(
            `${appConfig().storageUrl.avatar}${service_owner.avatar}`,
          );
        }

        // Format thumbnail URLs
        let thumbnail_urls = [];
        if (service?.thumbnails?.length > 0) {
          thumbnail_urls = service.thumbnails.map((thumb) => {
            return SojebStorage.url(
              `${appConfig().storageUrl.attachment}${thumb}`,
            );
          });
        }

        return {
          ...restOfOrder,
          service_owner: {
            ...service_owner,
            avatar_url: avatar_url,
          },
          service: {
            ...service,
            thumbnail_urls: thumbnail_urls,
          },
        };
      });

      const formattedOrders = await Promise.all(formattedOrdersPromises);

      return {
        success: true, // Added for consistency
        data: formattedOrders,
        meta,
      };
    } catch (error) {
      console.error('Failed to get user order details:', error);
      return {
        success: false,
        message: 'Failed to get your order details',
        error: error.message,
      };
    }
  }

  // find artist review by artist id
  async findArtistReviews(userId: string) {
    try {
      const userWithReviews = await this.prisma.user.findUniqueOrThrow({
        where: { id: userId, type: 'artist' },
        select: {
          id: true,
          total_reviews: true,
          average_rating: true,
          received_reviews: {
            select: {
              id: true,
              created_at: true,
              rating: true,
              comment: true,
              reviewed_by: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                  avatar: true,
                },
              },
            },
          },
        },
      });
      return {
        success: true,
        message: 'get user reviews successfully',
        data: userWithReviews,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get user reviews',
      };
    }
  }

  async updateMemberStatus(userId: string, status: MemberStatus) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found',
        };
      }

      const updatedUser = await this.prisma.user.update({
        where: { id: userId },
        data: {
          member_status: status,
        },
      });

      // Send Notification
      await this.notificationService.createAndSendNotification({
        receiverId: userId,
        audience: NotificationAudience.PROMO,
        notificationType: NotificationType.ACCOUNT_MEMBER_STATUS_UPDATED,
        referenceType: NotificationReferenceType.USER,
        referenceId: userId,
        title: 'Account Status Updated',
        text: `Your account status has been updated to ${status}`,
        metadata: {
          user_id: userId,
          status,
        },
        emailSubject: 'Account status updated',
        emailTemplate: 'notification-email',
      });

      // Send Email
      if (updatedUser.email) {
        await this.mailService.sendMemberStatusUpdateEmail({
          email: updatedUser.email,
          name: updatedUser.name || updatedUser.username,
          status: status,
        });
      }

      // Emit event via MessageGateway
      this.messageGateway.server.to(userId).emit('memberStatusUpdate', {
        updatedUser,
      });

      return {
        success: true,
        message: 'Member status updated successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to update member status',
      };
    }
  }

  async findMusicianEarning(
    id: string,
    page?: number,
    limit?: number,
    from?: string,
    to?: string,
    status?: string,
  ) {
    try {
      const musician = await this.prisma.user.findUnique({
        where: { id: id },
      });
      if (!musician) {
        return {
          success: false,
          message: 'Musician not found',
        };
      }

      const whereCondition: any = {
        service_owner_id: id,
      };

      if (from && to) {
        whereCondition.created_at = {
          gte: new Date(from),
          lte: new Date(to),
        };
      } else if (from) {
        whereCondition.created_at = {
          gte: new Date(from),
        };
      } else if (to) {
        whereCondition.created_at = {
          lte: new Date(to),
        };
      }

      if (status) {
        whereCondition.payment_status = status;
      }

      const [musicianEarning, total] = await this.prisma.$transaction([
        this.prisma.order.findMany({
          where: whereCondition,
          select: {
            id: true,
            order_number: true,
            created_at: true,
            delivery_time: true,
            total: true,
            payment_status: true,
            order_user: {
              select: {
                id: true,
                username: true,
              },
            },
          },
          orderBy: {
            created_at: 'desc',
          },
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.order.count({
          where: whereCondition,
        }),
      ]);

      const formattedEarnings = musicianEarning.map((earning) => ({
        id: earning.id,
        order_number: earning.order_number,
        order_date: earning.created_at,
        delivery_date: earning.delivery_time,
        amount: earning.total,
        payment_status: earning.payment_status,
        order_by_id: earning.order_user?.id,
        order_by: earning.order_user?.username,
      }));

      return {
        success: true,
        message: 'Musician earning fetched successfully',
        data: formattedEarnings,
        meta: {
          total: total,
          totalPage: Math.ceil(total / limit),
          page,
          limit,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch musician earning',
      };
    }
  }

  async findArtistBillingHistory(
    id: string,
    page?: number,
    limit?: number,
    from?: string,
    to?: string,
    order_number?: string,
  ) {
    try {
      const take = limit || 10;
      const skip = (page - 1) * limit;

      const whereCondition: any = {
        order_user_id: id,
      };

      if (from && to) {
        whereCondition.created_at = {
          gte: new Date(from),
          lte: new Date(to),
        };
      } else if (from) {
        whereCondition.created_at = {
          gte: new Date(from),
        };
      } else if (to) {
        whereCondition.created_at = {
          lte: new Date(to),
        };
      }

      if (order_number) {
        whereCondition.order_number = {
          contains: order_number,
          mode: 'insensitive',
        };
      }

      const [artistBillingHistory, total] = await this.prisma.$transaction([
        this.prisma.order.findMany({
          where: whereCondition,
          select: {
            id: true,
            order_number: true,
            created_at: true,
            delivery_time: true,
            total: true,
            payment_status: true,
            user: {
              select: {
                id: true,
                username: true,
              },
            },
            service: {
              select: {
                id: true,
                title: true,
              },
            },
          },
          orderBy: {
            created_at: 'desc',
          },
          skip,
          take,
        }),
        this.prisma.order.count({
          where: whereCondition,
        }),
      ]);

      return {
        success: true,
        message: 'Artist billing history fetched successfully',
        data: artistBillingHistory,
        meta: {
          total: total,
          totalPage: Math.ceil(total / limit),
          page,
          limit,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch artist billing history',
      };
    }
  }

  async findAllOrders(
    page: number = 1,
    limit: number = 10,
    from?: string,
    to?: string,
    days?: string,
    order_number?: string,
    status?: string,
  ) {
    try {
      const take = Number(limit) || 10;
      const skip = (Number(page) - 1) * take;

      const whereCondition: any = {};

      if (days) {
        const daysCount = parseInt(days);
        if (!isNaN(daysCount)) {
          const paramsDate = new Date();
          paramsDate.setDate(paramsDate.getDate() - daysCount);
          whereCondition.created_at = {
            gte: paramsDate,
          };
        }
      } else if (from && to) {
        whereCondition.created_at = {
          gte: new Date(from),
          lte: new Date(to),
        };
      }

      if (order_number) {
        whereCondition.order_number = {
          contains: order_number,
          mode: 'insensitive',
        };
      }

      if (status === 'revision') {
        whereCondition.delivery_revision_history = {
          some: {},
        };
        whereCondition.status = {
          notIn: ['completed', 'delivered', 'cancelled', 'disputed'],
        };
      } else if (status) {
        whereCondition.status = status;
      }

      const [orders, total] = await this.prisma.$transaction([
        this.prisma.order.findMany({
          where: whereCondition,
          select: {
            id: true,
            order_number: true,
            created_at: true,
            delivery_time: true,
            total: true,
            status: true,
            order_user: {
              select: {
                id: true,
                username: true,
              },
            },
            user: {
              select: {
                id: true,
                username: true,
              },
            },
            service: {
              select: {
                id: true,
                title: true,
              },
            },
            conversation: {
              select: {
                id: true,
              },
            },
          },
          orderBy: {
            created_at: 'desc',
          },
          skip,
          take,
        }),
        this.prisma.order.count({
          where: whereCondition,
        }),
      ]);

      return {
        success: true,
        message: 'Orders fetched successfully',
        data: orders,
        meta: {
          total: total,
          totalPage: Math.ceil(total / limit),
          page,
          limit,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch orders',
      };
    }
  }

  async findAllOrdersCounts() {
    try {
      const [
        totalOrders,
        totalPendingOrders,
        totalDeliveredOrders,
        totalDisputedOrders,
        totalCancelledOrders,
      ] = await Promise.all([
        this.prisma.order.count(),
        this.prisma.order.count({
          where: {
            status: 'pending',
          },
        }),
        this.prisma.order.count({
          where: {
            status: 'delivered',
          },
        }),
        this.prisma.order.count({
          where: {
            status: 'disputed',
          },
        }),
        this.prisma.order.count({
          where: {
            status: 'cancelled',
          },
        }),
      ]);

      return {
        success: true,
        message: 'Orders counts fetched successfully',
        data: {
          total_orders: totalOrders,
          total_pending_orders: totalPendingOrders,
          total_delivered_orders: totalDeliveredOrders,
          total_disputed_orders: totalDisputedOrders,
          total_cancelled_orders: totalCancelledOrders,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all orders counts',
      };
    }
  }

  async findAllMessages(conversationId: string) {
    try {
      const messages = await this.prisma.message.findMany({
        where: {
          conversation_id: conversationId,
        },
        orderBy: {
          created_at: 'asc',
        },
        select: {
          id: true,
          message: true,
          message_type: true,
          is_read: true,
          status: true,
          metadata: true,
          created_at: true,
          updated_at: true,
          attachments: {
            select: {
              id: true,
              created_at: true,
              updated_at: true,
              file: true,
              type: true,
              message_id: true,
            },
          },
          sender: {
            select: {
              id: true,
              username: true,
              avatar: true,
            },
          },
          receiver: {
            select: {
              id: true,
              username: true,
              avatar: true,
            },
          },
        },
      });
      const formattedMessages = messages.map((message) => {
        let senderAvatarUrl = null;
        if (message.sender && message.sender.avatar) {
          senderAvatarUrl = SojebStorage.url(
            `${appConfig().storageUrl.avatar}${message.sender.avatar}`,
          );
        }

        let receiverAvatarUrl = null;
        if (message.receiver && message.receiver.avatar) {
          receiverAvatarUrl = SojebStorage.url(
            `${appConfig().storageUrl.avatar}${message.receiver.avatar}`,
          );
        }

        const formattedAttachments =
          message.attachments?.map((attachment) => {
            let fileUrl = null;
            if (attachment.file) {
              fileUrl = SojebStorage.url(
                `${appConfig().storageUrl.attachment}${attachment.file}`,
              );
            }
            return {
              ...attachment,
              file_url: fileUrl,
            };
          }) || [];

        return {
          ...message,
          sender: message.sender
            ? { ...message.sender, avatar_url: senderAvatarUrl }
            : null,
          receiver: message.receiver
            ? { ...message.receiver, avatar_url: receiverAvatarUrl }
            : null,
          attachments: formattedAttachments,
        };
      });

      return {
        success: true,
        message: 'Messages fetched successfully',
        data: formattedMessages,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all messages',
      };
    }
  }

  async findMessage(id: string) {
    try {
      const message = await this.prisma.message.findUnique({
        where: {
          id,
        },
        select: {
          id: true,
          message: true,
          message_type: true,
          is_read: true,
          status: true,
          metadata: true,
          created_at: true,
          updated_at: true,
          attachments: {
            select: {
              id: true,
              created_at: true,
              updated_at: true,
              file: true,
              type: true,
              message_id: true,
            },
          },
          sender: {
            select: {
              id: true,
              username: true,
              avatar: true,
            },
          },
          receiver: {
            select: {
              id: true,
              username: true,
              avatar: true,
            },
          },
          conversation: {
            select: {
              id: true,
            },
          },
        },
      });

      let senderAvatarUrl = null;
      if (message.sender && message.sender.avatar) {
        senderAvatarUrl = SojebStorage.url(
          `${appConfig().storageUrl.avatar}/${message.sender.avatar}`,
        );
      }

      let receiverAvatarUrl = null;
      if (message.receiver && message.receiver.avatar) {
        receiverAvatarUrl = SojebStorage.url(
          `${appConfig().storageUrl.avatar}/${message.receiver.avatar}`,
        );
      }

      const formattedAttachments =
        message.attachments?.map((attachment) => {
          let fileUrl = null;
          if (attachment.file) {
            fileUrl = SojebStorage.url(
              `${appConfig().storageUrl.attachment}/${attachment.file}`,
            );
          }
          return {
            ...attachment,
            file_url: fileUrl,
          };
        }) || [];

      const formattedMessage = {
        ...message,
        sender: message.sender
          ? { ...message.sender, avatar_url: senderAvatarUrl }
          : null,
        receiver: message.receiver
          ? { ...message.receiver, avatar_url: receiverAvatarUrl }
          : null,
        attachments: formattedAttachments,
      };

      return {
        success: true,
        message: 'Message details fetched successfully',
        data: formattedMessage,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get message details',
      };
    }
  }

  async findRequirementMessage(conversationId: string) {
    try {
      const message = await this.prisma.message.findFirst({
        where: {
          conversation_id: conversationId,
          message_type: 'REQUIREMENTS',
        },
        select: {
          id: true,
          message: true,
          message_type: true,
          is_read: true,
          status: true,
          metadata: true,
          created_at: true,
          updated_at: true,
          attachments: {
            select: {
              id: true,
              created_at: true,
              updated_at: true,
              file: true,
              type: true,
              message_id: true,
            },
          },
          sender: {
            select: {
              id: true,
              username: true,
              avatar: true,
            },
          },
          receiver: {
            select: {
              id: true,
              username: true,
              avatar: true,
            },
          },
          conversation: {
            select: {
              id: true,
            },
          },
        },
      });

      if (!message) {
        return {
          success: false,
          message: 'Requirement message not found',
        };
      }

      let senderAvatarUrl = null;
      if (message.sender && message.sender.avatar) {
        senderAvatarUrl = SojebStorage.url(
          `${appConfig().storageUrl.avatar}/${message.sender.avatar}`,
        );
      }

      let receiverAvatarUrl = null;
      if (message.receiver && message.receiver.avatar) {
        receiverAvatarUrl = SojebStorage.url(
          `${appConfig().storageUrl.avatar}/${message.receiver.avatar}`,
        );
      }

      const formattedAttachments =
        message.attachments?.map((attachment) => {
          let fileUrl = null;
          if (attachment.file) {
            fileUrl = SojebStorage.url(
              `${appConfig().storageUrl.attachment}/${attachment.file}`,
            );
          }
          return {
            ...attachment,
            file_url: fileUrl,
          };
        }) || [];

      const formattedMessage = {
        ...message,
        sender: message.sender
          ? { ...message.sender, avatar_url: senderAvatarUrl }
          : null,
        receiver: message.receiver
          ? { ...message.receiver, avatar_url: receiverAvatarUrl }
          : null,
        attachments: formattedAttachments,
      };

      return {
        success: true,
        message: 'Requirement message details fetched successfully',
        data: formattedMessage,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get requirement message details',
      };
    }
  }

  async findOrder(id: string) {
    try {
      const order = await this.prisma.order.findUnique({
        where: {
          id,
        },
        select: {
          id: true,
          delivery_time: true,
          status: true,
          calculated_delivery_date: true,
          package_name: true,
          order_number: true,
          track_quantity: true,
          revisions: true,
          price: true,
          total: true,
          created_at: true,
          updated_at: true,
          service: {
            select: {
              id: true,
              title: true,
              thumbnails: true,
            },
          },
        },
      });

      let thumbnail_urls = [];
      if (order?.service?.thumbnails?.length > 0) {
        thumbnail_urls = order.service.thumbnails.map((thumb) => {
          const filePath = `${appConfig().storageUrl.attachment}/${thumb}`;
          return SojebStorage.url(filePath);
        });
      }

      return {
        success: true,
        message: 'Order details fetched successfully',
        data: {
          ...order,
          service: {
            ...order.service,
            thumbnail_urls: thumbnail_urls,
          },
        },
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get order details',
      };
    }
  }

  async findMusicianArtistInfo(id: string) {
    try {
      const musicianArtistInfo = await this.prisma.order.findUnique({
        where: {
          id,
        },
        select: {
          id: true,
          order_user: {
            select: {
              id: true,
              username: true,
              title: true,
              avatar: true,
            },
          },
          user: {
            select: {
              id: true,
              username: true,
              title: true,
              avatar: true,
              average_rating: true,
              total_reviews: true,
              total_earnings: true,
              _count: {
                select: {
                  orders_as_service_owner: true,
                },
              },
            },
          },
        },
      });
      if (!musicianArtistInfo) {
        return {
          success: false,
          message: 'Musician artist info not found',
        };
      }

      let orderUserAvatarUrl = null;
      if (
        musicianArtistInfo.order_user &&
        musicianArtistInfo.order_user.avatar
      ) {
        orderUserAvatarUrl = SojebStorage.url(
          `${appConfig().storageUrl.avatar}/${musicianArtistInfo.order_user.avatar}`,
        );
      }

      let userAvatarUrl = null;
      if (musicianArtistInfo.user && musicianArtistInfo.user.avatar) {
        userAvatarUrl = SojebStorage.url(
          `${appConfig().storageUrl.avatar}/${musicianArtistInfo.user.avatar}`,
        );
      }

      const { _count, ...restUser } = musicianArtistInfo.user || {};

      const formattedData = {
        ...musicianArtistInfo,
        artist: musicianArtistInfo.order_user
          ? {
            ...musicianArtistInfo.order_user,
            avatar_url: orderUserAvatarUrl,
          }
          : null,
        musician: musicianArtistInfo.user
          ? {
            ...restUser,
            avatar_url: userAvatarUrl,
            total_order: _count?.orders_as_service_owner || 0,
          }
          : null,
      };

      delete formattedData.order_user;
      delete formattedData.user;

      return {
        success: true,
        message: 'Musician artist info fetched successfully',
        data: formattedData,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get musician artist info',
      };
    }
  }

  async findOrderDetails(id: string) {
    const order = await this.prisma.order.findUnique({
      where: {
        id,
      },
      include: {
        time_extension_history: {
          orderBy: {
            created_at: 'desc',
          },
          take: 1,
        },
        service: {
          select: {
            id: true,
            title: true,
            thumbnails: true,
            audio_demos: true,
          },
        },
        conversation: {
          select: {
            id: true,
          },
        },
        order_user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            availability: true,
            first_name: true,
            last_name: true,
            username: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            availability: true,
            first_name: true,
            last_name: true,
            username: true,
          },
        },
      },
    });

    if (!order) throw new NotFoundException('Order not found');

    if (order.service.thumbnails?.length) {
      order.service['thumbnails_urls'] = order.service.thumbnails.map(
        (thumb) => {
          return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
        },
      );
    } else {
      order.service['thumbnails_urls'] = [];
    }

    if (order.service.audio_demos?.length) {
      order.service['audio_demos_urls'] = order.service.audio_demos.map(
        (demo) => {
          return SojebStorage.url(appConfig().storageUrl.attachment + demo);
        },
      );
    } else {
      order.service['audio_demos_urls'] = [];
    }

    if (order.order_user.avatar) {
      order.order_user['avatar_url'] = SojebStorage.url(
        appConfig().storageUrl.avatar + order.order_user.avatar,
      );
    } else {
      order.order_user['avatar_url'] = null;
    }

    if (order.user.avatar) {
      order.user['avatar_url'] = SojebStorage.url(
        appConfig().storageUrl.avatar + order.user.avatar,
      );
    } else {
      order.user['avatar_url'] = null;
    }

    // upload_reference_tracks urls
    if (order.upload_reference_tracks?.length) {
      order['upload_reference_tracks_urls'] = order.upload_reference_tracks.map(
        (track) => {
          return SojebStorage.url(appConfig().storageUrl.attachment + track);
        },
      );
    } else {
      order['upload_reference_tracks_urls'] = [];
    }

    return {
      success: true,
      data: order,
    };
  }
}
