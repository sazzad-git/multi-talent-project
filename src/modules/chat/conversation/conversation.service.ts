import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { PrismaService } from '../../../prisma/prisma.service';
import { ConversationType, MemberStatus, MessageStatus, ServiceStatus } from '@prisma/client';
import appConfig from '../../../config/app.config';
import { SojebStorage } from '../../../common/lib/Disk/SojebStorage';
import { DateHelper } from '../../../common/helper/date.helper';
import { MessageGateway } from '../message/message.gateway';
import { FindAllOrderPageConversationDto } from './dto/find-order-page-conversation.dto';

@Injectable()
export class ConversationService {
  constructor(
    private prisma: PrismaService,
    private readonly messageGateway: MessageGateway,
  ) {}

  async create(createConversationDto: CreateConversationDto) {
    // try {
 const data: any = {};

    if (createConversationDto.creator_id) {
      data.creator_id = createConversationDto.creator_id;
    }
    if (createConversationDto.participant_id) {
      data.participant_id = createConversationDto.participant_id;
    }

    if (createConversationDto.service_id) {
      data.service_id = createConversationDto.service_id;
    }

    if (createConversationDto.order_id) {
      data.order_id = createConversationDto.order_id;
      data.type = ConversationType.order_page;
    }


    if (data.creator_id === data.participant_id) {
      throw new BadRequestException('You cannot create a conversation with yourself');
    }

    const [creator, participant, service] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: data.creator_id },
        select: {
          id: true,
          deleted_at: true,
          member_status: true,
        },
      }),
      this.prisma.user.findUnique({
        where: { id: data.participant_id },
        select: {
          id: true,
          deleted_at: true,
          member_status: true,
        },
      }),
      data.service_id
        ? this.prisma.service.findUnique({
            where: { id: data.service_id },
            select: {
              id: true,
              user_id: true,
              publish: true,
              disable: true,
              status: true,
            },
          })
        : Promise.resolve(null),
    ]);

    this.assertConversationUserAvailable(creator, 'Creator');
    this.assertConversationUserAvailable(participant, 'Participant');

    if (service) {
      if (
        service.publish !== true ||
        service.disable === true ||
        service.status !== ServiceStatus.Active
      ) {
        throw new BadRequestException('Service is not available');
      }
    }

   



    // check if conversation exists
    let conversation = await this.prisma.conversation.findFirst({
      select: {
        id: true,
        creator_id: true,
        participant_id: true,
        created_at: true,
        updated_at: true,
        creator: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            name: true,
            avatar: true,
            availability: true,
            last_online_at: true,
            online_status: true,  
            country: true,
            created_at: true,
            language: true,
            instrument: true,
            experiences: true,
            order_completed: true,
            average_rating: true,
            total_earnings: true,
            total_reviews: true, 
          },
        },
        participant: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            name: true,
            avatar: true,
            availability: true,
            last_online_at: true,
            online_status: true,
            country: true,
            created_at: true,
            language: true,
            instrument: true,
            experiences: true,
            order_completed: true,
            average_rating: true,
            total_earnings: true,
            total_reviews: true,
          },
        },
        order: true,
        service: true,
        messages: {
          orderBy: {
            created_at: 'desc',
          },
          take: 1,
          select: {
            id: true,
            message: true,
            created_at: true,
          },
        },
      },
      where: {
        // creator_id: data.creator_id,
        // participant_id: data.participant_id,
        ...data,
      },
    });

    if (conversation) {
      return {
        success: false,
        message: 'Conversation already exists',
        data: conversation,
      };
    }

    conversation = await this.prisma.conversation.create({
      select: {
        id: true,
        creator_id: true,
        participant_id: true,
        created_at: true,
        updated_at: true,
        type: true,
        creator: {
          select: {
            id: true,
            name: true,
            username: true,
            first_name: true,
            last_name: true,
            avatar: true,
            availability: true,
            last_online_at: true,
            online_status: true,
            country: true,
            created_at: true,
            language: true,
            instrument: true,
            experiences: true,
            order_completed: true,
            average_rating: true,
            total_earnings: true,
            total_reviews: true,
          },
        },
        participant: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            name: true,
            avatar: true,
            availability: true,
            last_online_at: true,
            online_status: true,
            country: true,
            created_at: true,
            language: true,
            instrument: true,
            experiences: true,
            order_completed: true,
            average_rating: true,
            total_earnings: true,
            total_reviews: true,
          },
        },
        order: true,
        service: true,
        messages: {
          orderBy: {
            created_at: 'desc',
          },
          take: 1,
          select: {
            id: true,
            message: true,
            created_at: true,
          },
        },
      },
      data: {
        ...data,
      },
    });

    // add image url
    if (conversation.creator.avatar) {
      conversation.creator['avatar_url'] = SojebStorage.url(
        appConfig().storageUrl.avatar + conversation.creator.avatar,
      );
    }
    if (conversation.participant.avatar) {
      conversation.participant['avatar_url'] = SojebStorage.url(
        appConfig().storageUrl.avatar + conversation.participant.avatar,
      );
    }

    // trigger socket event
    this.messageGateway.server.to(data.creator_id).emit('conversation', {
      from: data.creator_id,
      data: conversation,
    });
    this.messageGateway.server.to(data.participant_id).emit('conversation', {
      from: data.participant_id,
      data: conversation,
    });

    return {
      success: true,
      message: 'Conversation created successfully',
      data: conversation,
    };
    // } catch (error) {
    //   return {
    //     success: false,
    //     message: error.message,
    //   };
    // }
  }

  async findAll(user_id: string, limit: number = 20, cursor?: string) {
    try {
      const take = limit + 1;
      const conversations = await this.prisma.conversation.findMany({
        take,
        ...(cursor && {
          skip: 1,
          cursor: { id: cursor },
        }),
        where: {
          type: ConversationType.inbox,
          OR: [{ creator_id: user_id }, { participant_id: user_id }],
        },
        orderBy: {
          updated_at: 'desc',
        },
        select: {
          id: true,
          creator_id: true,
          participant_id: true,
          created_at: true,
          updated_at: true,
          type: true,
          creator: {
            select: {
              id: true,
              username: true,
            first_name: true,
            last_name: true,
              name: true,
              avatar: true,
              availability: true,
              last_online_at: true,
              online_status: true,
              country: true,
              created_at: true,
              language: true,
              instrument: true,
              experiences: true,
              order_completed: true,
              average_rating: true,
              total_earnings: true,
              total_reviews: true,
            },
          },
          participant: {
            select: {
              id: true,
              username: true,
            first_name: true,
            last_name: true,
              name: true,
              avatar: true,
              availability: true,
              last_online_at: true,
              online_status: true,
              country: true,
              created_at: true,
              language: true,
              instrument: true,
              experiences: true,
              order_completed: true,
              average_rating: true,
              total_earnings: true,
              total_reviews: true,
            },
          },
          order: true,
          service: true,
          messages: {
            orderBy: {
              created_at: 'desc',
            },
            take: 1,
            select: {
              id: true,
              message: true,
              created_at: true,
            },
          },
          _count: {
            select: {
              messages: {
                where: {
                  status: MessageStatus.PENDING,
                  receiver_id: user_id,
                },
              },
            },
          },
        },
      });

      let nextCursor: typeof cursor | undefined = undefined;
      if (conversations.length > limit) {
        const nextItem = conversations.pop();
        nextCursor = nextItem.id;
      }

      // add image url
      for (const conversation of conversations) {
        conversation['unread_count'] = conversation._count?.messages || 0;
        delete conversation['_count'];

        if (conversation.creator.avatar) {
          conversation.creator['avatar_url'] = SojebStorage.url(
            appConfig().storageUrl.avatar + conversation.creator.avatar,
          );
        }
        if (conversation.participant.avatar) {
          conversation.participant['avatar_url'] = SojebStorage.url(
            appConfig().storageUrl.avatar + conversation.participant.avatar,
          );
        }
      }

      return {
        success: true,
        data: conversations,
        pagination: {
          nextCursor,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // find all order_page conversations
  async findAllOrderPage(
    user_id: string,
    findAllOrderPageConversationDto: FindAllOrderPageConversationDto,
  ) {
    const { status, limit, page } = findAllOrderPageConversationDto;
    const skip = (page - 1) * limit || 0;

    const where = {
      type: ConversationType.order_page,
      OR: [{ creator_id: user_id }, { participant_id: user_id }],
      order: {
        is_requirements_pending: false,
      },
    };

    if (status) {
      where['order'] = {
        is_requirements_pending: false,
        status: status,
      } as any;
    }

    const conversations = await this.prisma.conversation.findMany({
      where,
      orderBy: {
        updated_at: 'desc',
      },
      select: {
        id: true,
        creator_id: true,
        participant_id: true,
        created_at: true,
        updated_at: true,
        type: true,
        creator: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            name: true,
            avatar: true,
            availability: true,
            last_online_at: true,
            online_status: true,
            country: true,
            created_at: true,
            language: true,
            instrument: true,
            experiences: true,
            order_completed: true,
            average_rating: true,
            total_earnings: true,
            total_reviews: true,
          },
        },
        participant: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            name: true,
            avatar: true,
            availability: true,
            last_online_at: true,
            online_status: true,
            country: true,
            created_at: true,
            language: true,
            instrument: true,
            experiences: true,
            order_completed: true,
            average_rating: true,
            total_earnings: true,
            total_reviews: true,
          },
        },
        order: {
          select: {
            id: true,
            package_name: true,
            price: true,
            created_at: true,
            is_requirements_pending: true,
            status: true,
            calculated_delivery_date: true,
          },
        },
        service: {
          select: {
            id: true,
            thumbnails: true,
            title: true,
          },
        },
        _count: {
          select: {
            messages: {
              where: {
                status: MessageStatus.PENDING,
                receiver_id: user_id,
              },
            },
          },
        },
      },
      skip,
      take: limit,
    });

    // add image url
    for (const conversation of conversations) {
      conversation['unread_count'] = conversation._count?.messages || 0;
      delete conversation['_count'];

      if (conversation.creator.avatar) {
        conversation.creator['avatar_url'] = SojebStorage.url(
          appConfig().storageUrl.avatar + conversation.creator.avatar,
        );
      }
      if (conversation.participant.avatar) {
        conversation.participant['avatar_url'] = SojebStorage.url(
          appConfig().storageUrl.avatar + conversation.participant.avatar,
        );
      }
      if (conversation.service.thumbnails) {
        conversation.service['thumbnails_urls'] =
          conversation.service.thumbnails.map((thumbnail) => {
            return SojebStorage.url(
              appConfig().storageUrl.attachment + thumbnail,
            );
          });
      }
    }

    const total = await this.prisma.conversation.count({ where });

    return {
      success: true,
      message: 'Order page conversations retrieved successfully',
      data: {
        conversations,
        pagination: {
          totalConversations: total,
          currentPage: page,
          limit,
          totalPages: Math.ceil(total / limit),
          hasNextPage: page * limit < total,
          hasPreviousPage: page > 1,
        },
      },
    };
  }

  async findOne(id: string, user_id: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: {
        OR: [{ id: id }],
      },
      select: {
        id: true,
        creator_id: true,
        participant_id: true,
        created_at: true,
        updated_at: true,
        type: true,
        creator: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            name: true,
            avatar: true,
            availability: true,
            last_online_at: true,
            online_status: true,
            country: true,
            created_at: true,
            language: true,
            instrument: true,
            experiences: true,
            order_completed: true,
            average_rating: true,
            total_earnings: true,
            total_reviews: true,
          },
        },
        participant: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            name: true,
            avatar: true,
            availability: true,
            last_online_at: true,
            online_status: true,
            country: true,
            created_at: true,
            language: true,
            instrument: true,
            experiences: true,
            order_completed: true,
            average_rating: true,
            total_earnings: true,
            total_reviews: true,
          },
        },
        order: true,
        service: true,
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    // check if user is part of the conversation or admin
    const isUserConversationParticipant =
      conversation.creator_id === user_id || conversation.participant_id === user_id;
    const isAdmin = await this.prisma.user.findFirst({
      where: {
        id: user_id,
        type: 'admin',
      },
    });

    if (!isUserConversationParticipant && !isAdmin) {
      throw new NotFoundException('Conversation not found');
    }



    // add image url
    if (conversation.creator.avatar) {
      conversation.creator['avatar_url'] = SojebStorage.url(
        appConfig().storageUrl.avatar + conversation.creator.avatar,
      );
    }

    return {
      success: true,
      data: conversation,
    };
  }

  async update(id: string, updateConversationDto: UpdateConversationDto) {
    try {
      const data = {};
      if (updateConversationDto.creator_id) {
        data['creator_id'] = updateConversationDto.creator_id;
      }
      if (updateConversationDto.participant_id) {
        data['participant_id'] = updateConversationDto.participant_id;
      }

      await this.prisma.conversation.update({
        where: { id },
        data: {
          ...data,
          updated_at: DateHelper.now(),
        },
      });

      return {
        success: true,
        message: 'Conversation updated successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async remove(id: string) {
    try {
      await this.prisma.conversation.delete({
        where: { id },
      });

      return {
        success: true,
        message: 'Conversation deleted successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async createDumy(createConversationDto: CreateConversationDto) {
    try {
      const newConversation = await this.prisma.conversation.create({
        data: {
          ...createConversationDto,
        },
      });

      return {
        success: true,
        message: 'Conversation created successfully.',
        data: newConversation,
      };
    } catch (error) {
      if (error.code === 'P2002') {
        return {
          success: false,
          message: 'A conversation for this order already exists.',
        };
      }

      console.error('Failed to create conversation:', error);
      return {
        success: false,
        message: 'An error occurred while creating the conversation.',
        error: error.message,
      };
    }
  }

  private assertConversationUserAvailable(user: any, label: string) {
    if (!user || user.deleted_at) {
      throw new NotFoundException(`${label} not found`);
    }

    if (
      user.member_status === MemberStatus.Suspend ||
      user.member_status === MemberStatus.Ban
    ) {
      throw new BadRequestException(`${label} is not available for chat`);
    }
  }
}
