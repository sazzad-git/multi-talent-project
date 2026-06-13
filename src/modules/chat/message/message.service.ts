// import { BadRequestException, Injectable } from '@nestjs/common';
// import { MessageStatus } from '@prisma/client';
// import appConfig from '../../../config/app.config';
// import { CreateMessageDto } from './dto/create-message.dto';
// import { PrismaService } from '../../../prisma/prisma.service';
// import { ChatRepository } from '../../../common/repository/chat/chat.repository';
// import { SojebStorage } from '../../../common/lib/Disk/SojebStorage';
// import { DateHelper } from '../../../common/helper/date.helper';
// import { MessageGateway } from './message.gateway';
// import { UserRepository } from '../../../common/repository/user/user.repository';
// import { Role } from '../../../common/guard/role/role.enum';
// import { AttachmentDto } from './dto/attachment.dto';

// @Injectable()
// export class MessageService {
//   constructor(
//     private prisma: PrismaService,
//     private readonly messageGateway: MessageGateway,
//   ) {}

//   // async create(user_id: string, createMessageDto: CreateMessageDto) {
//   //   try {
//   //     const data: any = {};

//   //     if (createMessageDto.conversation_id) {
//   //       data.conversation_id = createMessageDto.conversation_id;
//   //     }

//   //     if (createMessageDto.receiver_id) {
//   //       data.receiver_id = createMessageDto.receiver_id;
//   //     }

//   //     if (createMessageDto.message) {
//   //       data.message = createMessageDto.message;
//   //     }

//   //     // check if conversation exists
//   //     const conversation = await this.prisma.conversation.findFirst({
//   //       where: {
//   //         id: data.conversation_id,
//   //       },
//   //     });

//   //     if (!conversation) {
//   //       return {
//   //         success: false,
//   //         message: 'Conversation not found',
//   //       };
//   //     }

//   //     // check if receiver exists
//   //     const receiver = await this.prisma.user.findFirst({
//   //       where: {
//   //         id: data.receiver_id,
//   //       },
//   //     });

//   //     if (!receiver) {
//   //       return {
//   //         success: false,
//   //         message: 'Receiver not found',
//   //       };
//   //     }

//   //     const message = await this.prisma.message.create({
//   //       data: {
//   //         ...data,
//   //         status: MessageStatus.SENT,
//   //         sender_id: user_id,
//   //       },
//   //     });

//   //     // update conversation updated_at
//   //     await this.prisma.conversation.update({
//   //       where: {
//   //         id: data.conversation_id,
//   //       },
//   //       data: {
//   //         updated_at: DateHelper.now(),
//   //       },
//   //     });

//   //     // this.messageGateway.server
//   //     //   .to(this.messageGateway.clients.get(data.receiver_id))
//   //     //   .emit('message', { from: data.receiver_id, data: message });

//   //     return {
//   //       success: true,
//   //       data: message,
//   //       message: 'Message sent successfully',
//   //     };
//   //   } catch (error) {
//   //     return {
//   //       success: false,
//   //       message: error.message,
//   //     };
//   //   }
//   // }

//    async create(
//     senderId: string,
//     createDto: CreateMessageDto,
//     attachments: AttachmentDto[] = [],
//   ) {
//     try {
//       const conversation = await this.prisma.conversation.findUnique({
//         where: { id: createDto.conversation_id },
//         select: {
//           id: true,
//           participant_id: true,
//           creator_id: true,
//         },
//       });

//       if (!conversation) {
//         throw new BadRequestException('Conversation not found');
//       }

//       // Determine receiver
//       const receiverId =
//         conversation.creator_id === senderId
//           ? conversation.participant_id
//           : conversation.creator_id;

//       const message = await this.prisma.message.create({
//         data: {
//           message: createDto.message,
//           sender_id: senderId,
//           receiver_id: receiverId,
//           conversation_id: createDto.conversation_id,
//           attachments: {
//             createMany: {
//               data: attachments.map((att) => ({
//                 name: att.name,
//                 type: att.type,
//                 size: att.size,
//                 file: att.file,
//               })),
//             },
//           },
//         },
//         include: {
//           attachments: true,
//           sender: {
//             select: {
//               id: true,
//               name: true,
//               avatar: true,
//               availability: true,
//             },
//           },
//         },
//       });

//       // Update conversation last message
//       // await this.prisma.conversation.update({
//       //   where: { id: createDto.conversation_id },
//       //   data: {
//       //     updated_at: new Date(),
//       //     last_message_id: message.id,
//       //   },
//       // });

//       // full url for attachments
//       message.attachments.forEach((att) => {
//         att['file_url'] = SojebStorage.url(
//           appConfig().storageUrl.message_attachment + att.file,
//         );
//       });

//       return {
//         success: true,
//         data: message,
//       };
//     } catch (error) {
//       return {
//         success: false,
//         message: 'Failed to send message',
//         error: error.message,
//       };
//     }
//   }

//   async findAll({
//     user_id,
//     conversation_id,
//     limit = 20,
//     cursor,
//   }: {
//     user_id: string;
//     conversation_id: string;
//     limit?: number;
//     cursor?: string;
//   }) {
//     try {
//       const userDetails = await UserRepository.getUserDetails(user_id);

//       const where_condition = {
//         AND: [{ id: conversation_id }],
//       };

//       if (userDetails.type != Role.ADMIN) {
//         where_condition['OR'] = [
//           { creator_id: user_id },
//           { participant_id: user_id },
//         ];
//       }

//       const conversation = await this.prisma.conversation.findFirst({
//         where: {
//           ...where_condition,
//         },
//       });

//       if (!conversation) {
//         return {
//           success: false,
//           message: 'Conversation not found',
//         };
//       }

//       const paginationData = {};
//       if (limit) {
//         paginationData['take'] = limit;
//       }
//       if (cursor) {
//         paginationData['cursor'] = cursor ? { id: cursor } : undefined;
//       }

//       const messages = await this.prisma.message.findMany({
//         ...paginationData,
//         where: {
//           conversation_id: conversation_id,
//         },
//         orderBy: {
//           created_at: 'asc',
//         },
//         select: {
//           id: true,
//           message: true,
//           created_at: true,
//           status: true,
//           sender: {
//             select: {
//               id: true,
//               name: true,
//               avatar: true,
//             },
//           },
//           receiver: {
//             select: {
//               id: true,
//               name: true,
//               avatar: true,
//             },
//           },

//           attachment: {
//             select: {
//               id: true,
//               name: true,
//               type: true,
//               size: true,
//               file: true,
//             },
//           },
//         },
//       });

//       // add attachment url
//       for (const message of messages) {
//         if (message.attachment) {
//           message.attachment['file_url'] = SojebStorage.url(
//             appConfig().storageUrl.attachment + message.attachment.file,
//           );
//         }
//       }

//       // add image url
//       for (const message of messages) {
//         if (message.sender && message.sender.avatar) {
//           message.sender['avatar_url'] = SojebStorage.url(
//             appConfig().storageUrl.avatar + message.sender.avatar,
//           );
//         }
//         if (message.receiver && message.receiver.avatar) {
//           message.receiver['avatar_url'] = SojebStorage.url(
//             appConfig().storageUrl.avatar + message.receiver.avatar,
//           );
//         }
//       }

//       return {
//         success: true,
//         data: messages,
//       };
//     } catch (error) {
//       return {
//         success: false,
//         message: error.message,
//       };
//     }
//   }

//   async updateMessageStatus(message_id: string, status: MessageStatus) {
//     return await ChatRepository.updateMessageStatus(message_id, status);
//   }

//   async readMessage(message_id: string) {
//     return await ChatRepository.updateMessageStatus(
//       message_id,
//       MessageStatus.READ,
//     );
//   }

//   async updateUserStatus(user_id: string, status: string) {
//     return await ChatRepository.updateUserStatus(user_id, status);
//   }
// }

import { customAlphabet } from 'nanoid';
const nanoid = customAlphabet('1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ', 10);

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  DisputeStatus,
  MemberStatus,
  MessageStatus,
  MessageType,
  OrderStatus,
  Prisma,
  PrismaClient,
  TransactionDirection,
  TransactionStatus,
  TransactionType,
} from '@prisma/client';
import appConfig from '../../../config/app.config';
import { CreateMessageDto } from './dto/create-message.dto';
import { PrismaService } from '../../../prisma/prisma.service';
import { ChatRepository } from '../../../common/repository/chat/chat.repository';
import { SojebStorage } from '../../../common/lib/Disk/SojebStorage';
import { DateHelper } from '../../../common/helper/date.helper';
import { MessageGateway } from './message.gateway';
import { UserRepository } from '../../../common/repository/user/user.repository';
import { Role } from 'src/common/guard/role/role.enum';
import { AttachmentDto } from './dto/attachment.dto';
import { StripePayment } from 'src/common/lib/Payment/stripe/StripePayment';
import { NotificationAudience, NotificationService } from 'src/modules/application/notification/notification.service';
import { NotificationReferenceType, NotificationType } from '@prisma/client';
@Injectable()
export class MessageService {
  constructor(
    private prisma: PrismaService,
    private readonly messageGateway: MessageGateway,
    private readonly notificationService: NotificationService
  ) { }

  async create(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      const conversation = await this.prisma.conversation.findUnique({
        where: { id: createDto.conversation_id },
        select: {
          id: true,
          participant_id: true,
          creator_id: true,
          creator: {
            select: {
              id: true,
              deleted_at: true,
              member_status: true,
            }
          },
          participant: {
            select: {
              id: true,
              deleted_at: true,
              member_status: true,
            }
          },
        },
      });

      if (!conversation) {
        throw new BadRequestException('Conversation not found');
      }

      // Determine receiver
      // const receiverId =
      //   conversation.creator_id === senderId
      //     ? conversation.participant_id
      //     : conversation.creator_id;

      const isParticipant =
        conversation.creator_id === senderId ||
        conversation.participant_id === senderId;

      const isAdmin = await UserRepository.isAdmin(senderId);

      if (!isParticipant && !isAdmin) {
        throw new BadRequestException('Access denied');
      }

      const receiverId =
        conversation.creator_id === senderId
          ? conversation.participant_id
          : conversation.creator_id;

      const sender = conversation.creator_id === senderId ? conversation.creator : conversation.participant;
      const receiver = conversation.creator_id === senderId ? conversation.participant : conversation.creator;

      this.assertMessageUserAvailable(sender, 'Sender');
      this.assertMessageUserAvailable(receiver, 'Receiver');




      const message = await this.prisma.message.create({
        data: {
          message: createDto.message,
          sender_id: senderId,
          receiver_id: receiverId,
          conversation_id: createDto.conversation_id,
          attachments: {
            createMany: {
              data: attachments.map((att) => ({
                name: att.name,
                type: att.type,
                size: att.size,
                file: att.file,
              })),
            },
          },
        },
        include: {
          attachments: true,
          sender: {
            select: {
              id: true,
              name: true,
              avatar: true,
              availability: true,
              last_online_at: true,
            },
          },
          receiver: {
            select: {
              id: true,
              name: true,
              avatar: true,
              availability: true,
              last_online_at: true,
            },
          },
        },
      });

      // Update conversation last message
      // await this.prisma.conversation.update({
      //   where: { id: createDto.conversation_id },
      //   data: {
      //     updated_at: new Date(),
      //     last_message_id: message.id,
      //   },
      // });

      // full url for attachments
      message.attachments.forEach((att) => {
        att['file_url'] = SojebStorage.url(
          appConfig().storageUrl.message_attachment + att.file,
        );
      });

      // add avatar url
      if (message.sender.avatar) {
        message.sender['avatar_url'] = SojebStorage.get(
          appConfig().storageUrl.avatar + message.sender.avatar,
        );
      }
      if (message.receiver.avatar) {
        message.receiver['avatar_url'] = SojebStorage.get(
          appConfig().storageUrl.avatar + message.receiver.avatar,
        );
      }

      // console.log(message);
      return {
        success: true,
        message: 'Message sent successfully',
        data: message,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to send message',
        error: error.message,
      };
    }
  }

  async markAsRead(userId: string, messageId: string) {
    try {
      const message = await this.prisma.message.update({
        where: {
          id: messageId,
          receiver_id: userId,
        },
        data: {
          is_read: true,
          read_at: new Date(),
        },
      });

      return {
        success: true,
        data: message,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to mark message as read',
      };
    }
  }

  async getMessageById(id: string) {
    return this.prisma.message.findUnique({
      where: { id },
      include: {
        attachments: true,
        sender: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            avatar: true,
            availability: true,
            last_online_at: true,
          },
        },
      },
    });
  }

  async markMessagesAsRead(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      return { success: false, message: 'Conversation not found.' };
    }

    const message = await this.prisma.message.findFirst({
      where: {
        conversation_id: conversationId,
        receiver_id: userId,
        status: { not: 'READ' }, // Only update unread messages
      },
    });

    if (!message) {
      return { success: false, message: 'No unread messages found.' };
    }

    // Update all messages in the conversation where the receiver is the current user
    const updatedMessages = await this.prisma.message.updateMany({
      where: {
        conversation_id: conversationId,
        receiver_id: userId,
        status: { not: 'READ' }, // Only update unread messages
      },
      data: {
        status: 'READ', // Set to READ
        updated_at: new Date(), // Update the timestamp
      },
    });

    return {
      success: true,
      message: `Marked ${updatedMessages.count} messages as read.`,
      sender_id: message?.sender_id,
    };
  }

  async findAll({
    user_id,
    conversation_id,
    limit = 20,
    cursor,
  }: {
    user_id: string;
    conversation_id: string;
    limit?: number;
    cursor?: string;
  }) {
    // try {
    const userDetails = await UserRepository.getUserDetails(user_id);

    const where_condition = {
      AND: [{ id: conversation_id }],
    };

    if (userDetails.type != Role.ADMIN) {
      where_condition['OR'] = [
        { creator_id: user_id },
        { participant_id: user_id },
      ];
    }

    const conversation = await this.prisma.conversation.findFirst({
      where: {
        ...where_condition,
      },
    });

    if (!conversation) {
      // return {
      //   success: false,
      //   message: 'Conversation not found',
      // };
      throw new NotFoundException('Conversation not found');
    }

    const paginationData = {};
    if (limit) {
      paginationData['take'] = limit;
    }
    if (cursor) {
      paginationData['cursor'] = cursor ? { id: cursor } : undefined;
    }

    const messages = await this.prisma.message.findMany({
      ...paginationData,
      where: {
        conversation_id: conversation_id,
      },
      orderBy: {
        created_at: 'desc',
      },
      select: {
        id: true,
        message: true,
        created_at: true,
        status: true,
        sender: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            availability: true,
          },
        },
        receiver: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            availability: true,
          },
        },

        attachments: {
          select: {
            id: true,
            name: true,
            type: true,
            size: true,
            file: true,
          },
        },
      },
    });

    // add attachment url
    for (const message of messages) {
      if (message.attachments) {
        let fileUrls = [];
        for (const attachment of message.attachments) {
          const url = SojebStorage.url(
            appConfig().storageUrl.message_attachment + attachment.file,
          );
          fileUrls.push(url);
          attachment['file_url'] = url;
        }
        message['attachments_urls'] = fileUrls;
      }
    }

    // add image url
    for (const message of messages) {
      if (message.sender && message.sender.avatar) {
        message.sender['avatar_url'] = SojebStorage.url(
          appConfig().storageUrl.avatar + message.sender.avatar,
        );
      }
      if (message.receiver && message.receiver.avatar) {
        message.receiver['avatar_url'] = SojebStorage.url(
          appConfig().storageUrl.avatar + message.receiver.avatar,
        );
      }
    }

    return {
      success: true,
      data: messages,
      pagination: {
        cursor:
          messages.length > 0 ? messages?.[messages.length - 1]?.id : null,
      },
    };
    // } catch (error) {
    //   return {
    //     success: false,
    //     message: error.message,
    //   };
    // }
  }

  async updateMessageStatus(message_id: string, status: MessageStatus) {
    return await ChatRepository.updateMessageStatus(message_id, status);
  }

  async readMessage(message_id: string) {
    return await ChatRepository.updateMessageStatus(
      message_id,
      MessageStatus.READ,
    );
  }

  async updateUserStatus(user_id: string, status: string) {
    return await ChatRepository.updateUserStatus(user_id, status);
  }

  async getOrderTips(order_id: string, page: number, limit: number) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: order_id,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const tips = await this.prisma.tip.findFirst({
      where: {
        order_id: order_id,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return {
      success: true,
      data: tips,
    };
  }

  // Order message part from there
  //The single entry point for the controller
  async createOrderMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {

    // 1. Validate conversation and participants, and ensure sender is part of the conversation.
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: createDto.conversation_id },
      select: {
        id: true,
        participant: {
          select: {
            id: true,
            deleted_at: true,
            member_status: true,
          },
        },
        creator: {
          select: {
            id: true,
            deleted_at: true,
            member_status: true,
          },
        },
      },
    });

    if (!conversation) {
      throw new BadRequestException('Conversation not found');
    }

    // check sender is part of the conversation or admin
    const isParticipant =
      conversation.creator.id === senderId ||
      conversation.participant.id === senderId;

    const isAdmin = await UserRepository.isAdmin(senderId);

    if (!isParticipant && !isAdmin) {
      throw new BadRequestException('Access denied');
    }

    const sender = conversation.creator.id === senderId ? conversation.creator : conversation.participant;
    const receiver = conversation.creator.id === senderId ? conversation.participant : conversation.creator;

    this.assertMessageUserAvailable(sender, 'Sender');
    this.assertMessageUserAvailable(receiver, 'Receiver');



    let createdMessage;

    // 2. Delegate to the appropriate private handler based on message_type.
    switch (createDto.message_type) {
      case 'TEXT':
        createdMessage = await this.handleGenericMessage(
          senderId,
          createDto,
          attachments,
        );
        break;
      case 'REQUIREMENTS':
        createdMessage = await this.handleRequirementsMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'DELIVERY':
        createdMessage = await this.handleDeliveryMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'TIME_EXTENSION_REQUEST':
        createdMessage = await this.handleExtentionMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'EXTRA_SERVICE_OFFER':
        createdMessage = await this.handleExtraMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'REVISION_REQUEST':
        createdMessage = await this.handleRevisionRequestMessage(
          senderId,
          createDto,
          attachments,
        );
        break;
      case 'DELIVERY_ACCEPTED':
        createdMessage = await this.handleDeliveryAcceptMessage(
          senderId,
          createDto,
          attachments,
        );
        break;
      case 'EXTRA_SERVICE_RESPONSE':
        createdMessage = await this.handleExtraResponseMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'TIME_EXTENSION_RESPONSE':
        createdMessage = await this.hadleExtensionResponseMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'ORDER_CANCEL_REQUEST':
        createdMessage = await this.handleOrderCancelMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'REJECT_CANCEL_REQUEST':
        createdMessage = await this.handleRejectCancelRequestMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'ORDER_CANCEL_RESPONSE':
        createdMessage = await this.handleOrderCancelResponse(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'DISPUTE_ESCALATION':
        createdMessage = await this.handleAdminDisputeMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      case 'TIP':
        createdMessage = await this.handleTipMessage(
          senderId,
          createDto,
          attachments,
        );
        break;

      default:
        break;
    }

    if (
      createdMessage &&
      'success' in createdMessage &&
      createdMessage.success === false
    ) {
      return createdMessage;
    }

    return { success: true, data: createdMessage };
  }

  // PRIVATE HANDLERS: Each handles a specific message type
  // Create Text Message
  private async handleGenericMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      const { receiverId } = await this.validateConversationAndParticipant(
        createDto.conversation_id,
        senderId,
      );

      const data = await this.createMessageRecord(
        senderId,
        createDto,
        attachments,
        receiverId,
      );
      return data;
    } catch (error) {
      return {
        success: false,
        message: 'Unable to send message',
      };
    }
  }

  // create attachment message
  private async handleRequirementsMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      // Validate that the sender is the buyer for this order.
      const { order, receiverId } = await this.validateSenderIsBuyer(
        senderId,
        createDto.conversation_id,
      );

      // Business rule: Requirements can only be submitted once, when the order is pending them.
      if (!order.is_requirements_pending) {
        throw new BadRequestException(
          'Requirements for this order have already been submitted.',
        );
      }

      // Business rule: Requirements message should ideally contain attachments or a message.
      if (!createDto.message && (!attachments || attachments.length === 0)) {
        throw new BadRequestException(
          'Requirements message must contain either a description or attached files.',
        );
      }

      // Calculate the final delivery date based on the order's delivery time.
      const deliveryTimeInDays = parseInt(order.delivery_time, 10);
      const calculatedDeliveryDate = new Date();
      calculatedDeliveryDate.setDate(
        calculatedDeliveryDate.getDate() + deliveryTimeInDays,
      );

      // Perform all database writes within a transaction.
      return this.prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: {
            is_requirements_pending: false,
            calculated_delivery_date: calculatedDeliveryDate,
            project_brief: createDto.message,
          },
        });

        // Action B: Create the actual message record using the shared helper.
        const data = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        await this.notificationService.createAndSendNotification({
          receiverId: receiverId,
          audience: NotificationAudience.ORDER,
          notificationType: NotificationType.ORDER_REQUIREMENTS_SUBMITTED,
          referenceType: NotificationReferenceType.CONVERSATION,
          referenceId: createDto.conversation_id,
          title: 'New Requirements Submitted',
          text: 'Buyer has submitted requirements for the order',
          senderId: senderId,
          metadata: {
            order_id: order.id,
            message_id: data.id,
          },
          emailSubject: 'New requirements submitted',
          emailTemplate: 'notification-email',
        });

        return data;
      });
    } catch (error) {
      return {
        success: false,
        message: 'failed to create a message',
      };
    }
  }

  // create delivery message
  private async handleDeliveryMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      //Validate sender's role and get order/receiver info.
      const { order, receiverId } = await this.validateSenderIsSeller(
        senderId,
        createDto.conversation_id,
      );

      // A delivery must include at least one file.
      if (!attachments || attachments.length === 0) {
        return {
          success: false,
          message: 'A delivery message must include at least one file.',
        };
      }

      //Cannot deliver on an order that is already completed, cancelled, or disputed.
      if (
        ['completed', 'cancelled', 'disputed', 'delivered'].includes(
          order.status,
        )
      ) {
        return {
          success: false,
          message: 'Cannot deliver on an order',
        };
      }

      //Perform all database writes within a transaction for data integrity.
      return this.prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'delivered' },
        });

        console.log(order);

        await tx.deliveryRevisionHistory.create({
          data: {
            order_id: order.id,
            type: 'delivery',
            status: 'pending_approval',
            notes: createDto.message,
            files: attachments.map((att) => att.file),
          },
        });

        const data = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        await this.notificationService.createAndSendNotification({
          receiverId: receiverId,
          audience: NotificationAudience.ORDER,
          notificationType: NotificationType.ORDER_DELIVERY_SUBMITTED,
          referenceType: NotificationReferenceType.CONVERSATION,
          referenceId: createDto.conversation_id,
          title: 'Work Delivered',
          text: 'Your order delivery has been submitted',
          senderId: senderId,
          metadata: {
            order_id: order.id,
            message_id: data.id,
          },
          emailSubject: 'Your order has been delivered',
          emailTemplate: 'notification-email',
        });

        return data;
      });
    } catch (error) {
      return {
        success: false,
        message: 'Unabe to create delivery message',
      };
    }
  }

  // create extension message
  private async handleExtentionMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      //Validate that the sender is the seller for this order.
      const { order, receiverId } = await this.validateSenderIsSeller(
        senderId,
        createDto.conversation_id,
      );

      //Business rule: Cannot request extension on an order that is not active.
      if (
        ['completed', 'cancelled', 'disputed', 'delivered'].includes(
          order.status,
        )
      ) {
        throw new BadRequestException(
          `Cannot request a time extension for an order with status: ${order.status}`,
        );
      }
      // Business rule: Check if there is already a pending extension request for this order.
      const existingPendingRequest = await this.prisma.timeExtension.findFirst({
        where: {
          order_id: order.id,
          status: 'pending',
        },
      });

      if (existingPendingRequest) {
        throw new BadRequestException(
          'There is already a pending time extension request for this order. Please wait for the buyer to respond or withdraw the previous request.',
        );
      }

      //Validate metadata: Ensure the request includes the new deadline and a reason.
      const { new_deadline, reason } = createDto.metadata || {};
      if (!new_deadline || !reason) {
        throw new BadRequestException(
          'A time extension request must include a new_deadline and a reason in the metadata.',
        );
      }
      const newDeadlineDate = new Date(new_deadline);
      if (isNaN(newDeadlineDate.getTime()) || newDeadlineDate <= new Date()) {
        throw new BadRequestException(
          'The new deadline must be a valid future date.',
        );
      }

      //Perform all database writes within a transaction.
      return this.prisma.$transaction(async (tx) => {
        await tx.timeExtension.create({
          data: {
            order_id: order.id,
            new_deadline: newDeadlineDate,
            reason: reason,
            status: 'pending',
            requested_by: senderId,
          },
        });

        //Update the order to indicate that an extension has been requested.
        await tx.order.update({
          where: { id: order.id },
          data: { is_time_extension_requested: true },
        });

        //Create the actual message record using the shared helper.
        const data = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        await this.notificationService.createAndSendNotification({
          receiverId: receiverId,
          audience: NotificationAudience.ORDER,
          notificationType: NotificationType.ORDER_TIME_EXTENSION_REQUESTED,
          referenceType: NotificationReferenceType.CONVERSATION,
          referenceId: createDto.conversation_id,
          title: 'Time Extension Requested',
          text: 'Seller requested additional time for the order',
          senderId: senderId,
          metadata: {
            order_id: order.id,
            new_deadline,
            reason,
            message_id: data.id,
          },
          emailSubject: 'Time extension requested',
          emailTemplate: 'notification-email',
        });


        return data;
      });
    } catch (error) {
      return {
        success: false,
        message: 'Unabe to create time extension message',
      };
    }
  }

  //create extra service message
  private async handleExtraMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      //Validate sender is the seller and get order/receiver info.
      const { order, receiverId } = await this.validateSenderIsSeller(
        senderId,
        createDto.conversation_id,
      );

      const { title, price } = createDto.metadata;

      // Look for past offers that are still pending
      const existingPendingOffer =
        await this.prisma.extraServiceOffer.findFirst({
          where: {
            order_id: order.id,
            status: 'pending',
          },
        });

      if (existingPendingOffer) {
        throw new BadRequestException(
          'There is already a pending extra service offer for this order. Please wait for the buyer to respond.',
        );
      }

      // Perform all database writes within a transaction.
      return this.prisma.$transaction(async (tx) => {
        const newOffer = await tx.extraServiceOffer.create({
          data: {
            order_id: order.id,
            title: title,
            price: price,
            status: 'pending',
          },
        });

        if (!createDto.metadata) createDto.metadata = {};
        createDto.metadata.offer_id = newOffer.id;

        const message = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        await tx.extraServiceOffer.update({
          where: { id: newOffer.id },
          data: { message_id: message.id },
        });

        await this.notificationService.createAndSendNotification({
          receiverId: receiverId,
          audience: NotificationAudience.ORDER,
          notificationType: NotificationType.ORDER_EXTRA_SERVICE_OFFERED,
          referenceType: NotificationReferenceType.CONVERSATION,
          referenceId: createDto.conversation_id,
          title: 'Extra Service Offered',
          text: `Seller offered "${title}" for ${price}`,
          senderId: senderId,
          metadata: {
            order_id: order.id,
            offer_id: newOffer.id,
            message_id: message.id,
          },
          emailSubject: 'Extra service offered',
          emailTemplate: 'notification-email',
        });

        return message;
      });
    } catch (error) {
      return {
        success: false,
        message: 'Unabe to create time Service message',
      };
    }
  }

  //create revision request message
  private async handleRevisionRequestMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      const { order, receiverId } = await this.validateSenderIsBuyer(
        senderId,
        createDto.conversation_id,
      );

      if (order.status !== 'delivered') {
        throw new BadRequestException(
          `A revision can only be requested on a delivered order. The current status is '${order.status}'.`,
        );
      }

      const revisionRequestCount =
        await this.prisma.deliveryRevisionHistory.count({
          where: {
            order_id: order.id,
            type: 'revision_request',
          },
        });

      console.log(revisionRequestCount, order.revisions);
      const hasUnlimitedRevisions = order.revisions === -1;
      if (!hasUnlimitedRevisions && revisionRequestCount >= order.revisions) {
        return {
          success: false,
          message: 'You have used all available revisions for this order.',
        };
      }

      return this.prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'in_progress' },
        });

        await tx.deliveryRevisionHistory.create({
          data: {
            order_id: order.id,
            type: 'revision_request',
            status: 'in_progress',
            notes: createDto.message,
            files: attachments.map((att) => att.file),
          },
        });

        const data = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        await this.notificationService.createAndSendNotification({
          receiverId: receiverId,
          audience: NotificationAudience.ORDER,
          notificationType: NotificationType.ORDER_REVISION_REQUESTED,
          referenceType: NotificationReferenceType.CONVERSATION,
          referenceId: createDto.conversation_id,
          title: 'Revision Requested',
          text: 'Buyer requested a revision',
          senderId: senderId,
          metadata: {
            order_id: order.id,
            message_id: data.id,
          },
          emailSubject: 'Revision requested',
          emailTemplate: 'notification-email',
        });

        return data;
      });
    } catch (error) {
      return {
        success: false,
        message: 'Unabe to create time Service message',
      };
    }
  }

  //create delivery accept message
  private async handleDeliveryAcceptMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      //Validate that the sender is the buyer.
      const { order, receiverId } = await this.validateSenderIsBuyer(
        senderId,
        createDto.conversation_id,
      );

      //Business rule: An order can only be accepted if it's in 'delivered' status.
      if (order.status !== 'delivered') {
        throw new BadRequestException(
          `An order can only be accepted when its status is 'delivered'. The current status is '${order.status}'.`,
        );
      }

      //Perform all database writes within a transaction for data integrity.
      return this.prisma.$transaction(async (tx) => {
        const completedOrder = await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'completed',
            order_completed_date: new Date(),
          },
        });

        console.log(completedOrder);

        // Find the last delivery record and mark it as 'approved'.
        const lastDelivery = await tx.deliveryRevisionHistory.findFirst({
          where: { order_id: order.id, type: 'delivery' },
          orderBy: { created_at: 'desc' },
        });
        if (lastDelivery) {
          await tx.deliveryRevisionHistory.update({
            where: { id: lastDelivery.id },
            data: { status: 'approved' },
          });
        }

        const platformFeeConfig = await tx.platformFee.findFirst();
        const commissionPercent = Number(
          platformFeeConfig?.musician_platform_fee ?? 0,
        );
        const orderTotal = Number(completedOrder.total ?? 0);
        const platformFeeAmount = (orderTotal * commissionPercent) / 100;
        const sellerEarnings = orderTotal - platformFeeAmount;

        const sellerEarnedDecimal = new Prisma.Decimal(sellerEarnings);
        const platformEarnedDecimal = new Prisma.Decimal(platformFeeAmount);

        // Update the seller's statistics.
        await tx.user.update({
          where: { id: order.service_owner_id },
          data: {
            order_completed: { increment: 1 },
            total_earnings: { increment: sellerEarnedDecimal },
          },
        });

        const wallet = await this.ensureWalletInTx(tx, order.service_owner_id);

        await tx.wallet.update({
          where: { id: wallet.id },
          data: {
            pending_clearance: { increment: sellerEarnedDecimal },
          },
        });

        console.log(wallet);

        let platformWallet = await tx.platformWallet.findFirst();
        if (!platformWallet) {
          platformWallet = await tx.platformWallet.create({ data: {} });
        }

        await tx.platformWallet.update({
          where: { id: platformWallet.id },
          data: {
            pending_earnings: { increment: platformEarnedDecimal },
          },
        });

        await tx.transaction.create({
          data: {
            user_id: order.service_owner_id,
            wallet_id: wallet.id,
            order_id: order.id,
            type: TransactionType.ORDER_PAYMENT,
            direction: TransactionDirection.CREDIT,
            amount: sellerEarnedDecimal,
            status: TransactionStatus.COMPLETED,
            reference_id: order.id,
            description: 'Order earnings added to pending clearance',
          },
        });

        if (platformFeeAmount > 0) {
          await tx.transaction.create({
            data: {
              user_id: order.service_owner_id,
              order_id: order.id,
              type: TransactionType.COMMISSION,
              direction: TransactionDirection.CREDIT,
              amount: platformEarnedDecimal,
              status: TransactionStatus.COMPLETED,
              reference_id: order.id,
              description: 'Platform fee deducted from order',
            },
          });
        }

        //Create the "Delivery Accepted" message.
        const data = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        await this.notificationService.createAndSendNotification({
          receiverId: receiverId,
          audience: NotificationAudience.ORDER,
          notificationType: NotificationType.ORDER_DELIVERY_ACCEPTED,
          referenceType: NotificationReferenceType.CONVERSATION,
          referenceId: createDto.conversation_id,
          title: 'Delivery Accepted',
          text: 'Your delivery has been accepted by the buyer',
          senderId: senderId,
          metadata: {
            order_id: order.id,
            message_id: data.id,
          },
          emailSubject: 'Delivery accepted',
          emailTemplate: 'notification-email',
        });

        return data;
      });
    } catch (error) {
      return {
        success: false,
        message: 'unable to create accept order message',
      };
    }
  }

  // create ertra service buyer response message
  private async handleExtraResponseMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      //Validate that the sender is the buyer for this order.
      const { order, receiverId } = await this.validateSenderIsBuyer(
        senderId,
        createDto.conversation_id,
      );

      //Extract required data from metadata
      const { offer_id, response } = createDto.metadata || {};

      if (
        !offer_id ||
        !response ||
        !['accepted', 'rejected'].includes(response)
      ) {
        throw new BadRequestException(
          'Invalid metadata. response (accepted/rejected) and offer_id are required.',
        );
      }

      //Fetch the offer to ensure it exists and is pending
      const offer = await this.prisma.extraServiceOffer.findUnique({
        where: { id: offer_id },
      });

      if (!offer) {
        throw new NotFoundException('Extra service offer not found.');
      }

      if (offer.order_id !== order.id) {
        throw new BadRequestException(
          'This offer does not belong to the current order.',
        );
      }

      if (offer.status !== 'pending') {
        throw new BadRequestException(
          `Cannot respond to this offer. Current status is already: ${offer.status}`,
        );
      }

      let paymentIntentSecret: string | undefined;

      if (response === 'accepted') {
        const platformFeeConfig = await this.prisma.platformFee.findFirst();
        const artistFeePercent = Number(
          platformFeeConfig?.artist_platform_fee ?? 0,
        );
        const feeAmount = (offer.price * artistFeePercent) / 100;
        const totalAmountToPay = offer.price + feeAmount;

        let buyerUser = await this.prisma.user.findUnique({
          where: { id: senderId },
          select: { id: true, email: true, name: true, billing_id: true },
        });

        if (!buyerUser?.billing_id) {
          const customer = await StripePayment.createCustomer({
            user_id: buyerUser.id,
            email: buyerUser.email,
            name: buyerUser.name,
          });
          await this.prisma.user.update({
            where: { id: buyerUser.id },
            data: { billing_id: customer.id },
          });
          buyerUser.billing_id = customer.id;
        }

        const paymentIntent = await StripePayment.createPaymentIntent({
          amount: totalAmountToPay,
          currency: 'usd',
          customer_id: buyerUser.billing_id,
          metadata: {
            payment_type: 'extra_service',
            order_id: order.id,
            order_number: order.order_number || '',
            offer_id: offer.id,
            sender_id: senderId,
            receiver_id: receiverId,
            service_owner_id: receiverId,
            order_user_id: senderId,
            offer_title: offer.title,
            offer_price: String(offer.price),
          },
        });

        paymentIntentSecret = paymentIntent.client_secret;
      }

      //Perform database updates in a transaction
      return this.prisma.$transaction(async (tx) => {
        if (response === 'rejected') {
          await tx.extraServiceOffer.update({
            where: { id: offer_id },
            data: { status: 'rejected' },
          });
        } else if (response === 'accepted') {
          await tx.extraServiceOffer.update({
            where: { id: offer_id },
            data: { status: 'accepted' },
          });
        }

        createDto.metadata = {
          ...createDto.metadata,
          offer_title: offer.title,
          offer_price: offer.price,
          ...(paymentIntentSecret && { client_secret: paymentIntentSecret }),
        };

        const data = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        return data;
      });
    } catch (error) {
      return {
        success: false,
        message: 'Unable to process extra service response message',
      };
    }
  }

  // create extension response message
  private async hadleExtensionResponseMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      const { order, receiverId } = await this.validateSenderIsBuyer(
        senderId,
        createDto.conversation_id,
      );

      const { response } = createDto.metadata || {};

      if (!response || !['accepted', 'rejected'].includes(response)) {
        throw new BadRequestException(
          "Invalid metadata. 'response' field must be either 'accepted' or 'rejected'.",
        );
      }

      const pendingRequest = await this.prisma.timeExtension.findFirst({
        where: {
          order_id: order.id,
          status: 'pending',
        },
      });

      if (!pendingRequest) {
        throw new NotFoundException(
          'No pending time extension request found for this order to respond to.',
        );
      }

      return this.prisma.$transaction(async (tx) => {
        if (response === 'rejected') {
          await tx.timeExtension.update({
            where: { id: pendingRequest.id },
            data: {
              status: 'rejected',
              updated_by: senderId,
            },
          });

          await tx.order.update({
            where: { id: order.id },
            data: { is_time_extension_requested: false },
          });
        } else if (response === 'accepted') {
          await tx.timeExtension.update({
            where: { id: pendingRequest.id },
            data: {
              status: 'accepted',
              approval_date: new Date(),
              updated_by: senderId,
            },
          });

          await tx.order.update({
            where: { id: order.id },
            data: {
              calculated_delivery_date: pendingRequest.new_deadline,
              is_time_extension_requested: false,
            },
          });
        }

        createDto.metadata = {
          ...createDto.metadata,
          extension_id: pendingRequest.id,
          new_deadline: pendingRequest.new_deadline,
          response_status: response,
        };

        const data = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        await this.notificationService.createAndSendNotification({
          receiverId: receiverId,
          audience: NotificationAudience.ORDER,
          notificationType: NotificationType.ORDER_TIME_EXTENSION_RESPONDED,
          referenceType: NotificationReferenceType.CONVERSATION,
          referenceId: createDto.conversation_id,
          title: `Time Extension ${response === 'accepted' ? 'Accepted' : 'Rejected'}`,
          text: `Your time extension request was ${response}`,
          senderId: senderId,
          metadata: {
            order_id: order.id,
            extension_id: pendingRequest.id,
            message_id: data.id,
          },
          emailSubject: 'Time extension response',
          emailTemplate: 'notification-email',
        });

        return data;
      });
    } catch (error) {
      return {
        success: false,
        message: 'Unable to process extra service response message',
      };
    }
  }

  // Reject cancel request
  private async handleRejectCancelRequestMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      const { order, receiverId } = await this.validateOrderParticipant(
        senderId,
        createDto.conversation_id,
      );

      if (order.status !== 'disputed') {
        throw new BadRequestException(
          `Cannot cancel the cancellation request. Current order status is '${order.status}', but it should be 'disputed'.`,
        );
      }

      return await this.prisma.$transaction(async (tx) => {
        // Find Active Dispute created by this user
        const dispute = await tx.orderDispute.findFirst({
          where: {
            order_id: order.id,
            status: {
              in: [DisputeStatus.PENDING, DisputeStatus.ESCALATED_TO_ADMIN],
            },
          },
        });

        if (!dispute) {
          throw new BadRequestException(
            'No active cancellation request found to cancel.',
          );
        }

        if (dispute.requested_by_id !== senderId) {
          throw new ForbiddenException(
            'Only the person who initiated the cancellation request can cancel it.',
          );
        }

        // Revert order status to in_progress
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'in_progress',
          },
        });

        // Delete the dispute record so they can start fresh if needed, or keeping it clean
        await tx.orderDispute.delete({
          where: { id: dispute.id },
        });

        createDto.message_type = 'REJECT_CANCEL_REQUEST';
        createDto.metadata = {
          ...createDto.metadata,
          response_status: 'cancelled_by_requester',
          new_order_status: 'in_progress',
        };

        const messageData = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        return messageData;
      });
    } catch (error) {
      console.log('Error in handleRejectCancelRequestMessage:', error);
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Unable to cancel the request',
      };
    }
  }

  // create order cancel request message
  // Initial cancellation request OR Escalation
  private async handleOrderCancelMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      const { order, receiverId } = await this.validateOrderParticipant(
        senderId,
        createDto.conversation_id,
      );

      const nonCancellableStatuses = ['completed', 'delivered', 'cancelled'];
      if (nonCancellableStatuses.includes(order.status)) {
        throw new BadRequestException(
          `Cannot request cancellation for an order with status: '${order.status}'.`,
        );
      }

      if (!createDto.message && attachments.length === 0) {
        throw new BadRequestException('A reason is required.');
      }

      return await this.prisma.$transaction(async (tx) => {
        // Updated to await
        // ... (rest of logic same)
        // Find existing dispute or create new one
        let dispute = await tx.orderDispute.findFirst({
          where: {
            order_id: order.id,
            status: {
              in: [DisputeStatus.PENDING, DisputeStatus.ESCALATED_TO_ADMIN],
            },
          },
        });

        let messageType: MessageType = 'ORDER_CANCEL_REQUEST';
        let notifyAdmin = false;

        // Determine if this is an escalation
        if (
          order.has_previous_cancellation_attempt ||
          (dispute && dispute.status === DisputeStatus.PENDING)
        ) {
          if (order.has_previous_cancellation_attempt) {
            messageType = 'DISPUTE_ESCALATION';
            notifyAdmin = true;
          }
        }

        if (messageType === 'DISPUTE_ESCALATION') {
          // If it's an escalation, insure we have a dispute record and set it to escalated
          if (!dispute) {
            // Should exist but if not create one
            dispute = await tx.orderDispute.create({
              data: {
                order_id: order.id,
                requested_by_id: senderId,
                status: DisputeStatus.ESCALATED_TO_ADMIN,
                dispute_number: `D-${nanoid()}`,
              },
            });
          } else {
            dispute = await tx.orderDispute.update({
              where: { id: dispute.id },
              data: {
                status: DisputeStatus.ESCALATED_TO_ADMIN,
                updated_at: new Date(),
              },
            });
          }
        } else {
          // Standard Cancel Request
          if (!dispute) {
            dispute = await tx.orderDispute.create({
              data: {
                order_id: order.id,
                requested_by_id: senderId,
                status: DisputeStatus.PENDING,
                dispute_number: `DSP-${nanoid()}`,
              },
            });
          }
        }

        await tx.order.update({
          where: { id: order.id },
          data: { status: 'disputed' },
        });

        createDto.metadata = {
          ...createDto.metadata,
          request_role: senderId === order.order_user_id ? 'buyer' : 'seller',
          dispute_id: dispute.id,
        };

        createDto.message_type = messageType;

        const messageData = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );


        if (messageType === 'DISPUTE_ESCALATION') {
          const admins = await tx.user.findMany({
            where: { type: 'admin' },
            select: { id: true },
          });

          await Promise.all(
            admins.map((admin) =>
              this.notificationService.createAndSendNotification({
                receiverId: admin.id,
                audience: NotificationAudience.ORDER,
                notificationType: NotificationType.ORDER_DISPUTE_ESCALATED,
                referenceType: NotificationReferenceType.DISPUTE,
                referenceId: dispute.id,
                title: 'Order Dispute Escalated',
                text: 'A disputed order needs admin review',
                senderId: senderId,
                metadata: {
                  order_id: order.id,
                  dispute_id: dispute.id,
                  message_id: messageData.id,
                },
                emailSubject: 'Order dispute escalated',
                emailTemplate: 'notification-email',
              }),
            ),
          );
        } else {
          await this.notificationService.createAndSendNotification({
            receiverId: receiverId,
            audience: NotificationAudience.ORDER,
            notificationType: NotificationType.ORDER_CANCEL_REQUESTED,
            referenceType: NotificationReferenceType.CONVERSATION,
            referenceId: createDto.conversation_id,
            title: 'Order Cancellation Requested',
            text: 'A cancellation request was sent for the order',
            senderId: senderId,
            metadata: {
              order_id: order.id,
              dispute_id: dispute.id,
              message_id: messageData.id,
            },
            emailSubject: 'Order cancellation requested',
            emailTemplate: 'notification-email',
          });
        }

        return { ...messageData, notifyAdmin };
      });
    } catch (error) {
      console.log(
        'Error in handleOrderCancelMessage:',
        error instanceof Error ? error.message : error,
      );
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Unable to process cancel request message',
      };
    }
  }

  // create admin cancel order action
  private async handleOrderCancelResponse(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      const { order, receiverId } = await this.validateOrderParticipant(
        senderId,
        createDto.conversation_id,
      );

      if (order.status !== 'disputed') {
        throw new BadRequestException(
          `Cannot respond to cancellation request. Current order status is '${order.status}', but it should be 'disputed'.`,
        );
      }

      const { response } = createDto.metadata || {};
      if (!['accepted', 'rejected'].includes(response)) {
        throw new BadRequestException(
          "Invalid response in metadata. Must be 'accepted' or 'rejected'.",
        );
      }

      return this.prisma.$transaction(async (tx) => {
        let newStatus: string;

        // Find Active Dispute
        const dispute = await tx.orderDispute.findFirst({
          where: {
            order_id: order.id,
            status: DisputeStatus.PENDING,
          },
        });

        // Even if no dispute found (legacy data?), we should probably handle it or just ignore if strictness isn't required.
        // Assuming strictness:
        // if (!dispute) throw new BadRequestException("No active dispute found to respond to.");

        if (response === 'accepted') {
          // TODO: IMPORTANT - FINANCIAL LOGIC HERE
          newStatus = 'cancelled';
          await tx.order.update({
            where: { id: order.id },
            data: {
              status: OrderStatus.cancelled,
              order_completed_date: new Date(),
              clearance_status: 'released',
            },
          });

          // Make sure buyer has a wallet
          const buyerWallet = await this.ensureWalletInTx(
            tx,
            order.order_user_id,
          );
          const refundAmount = new Prisma.Decimal(order.total);

          // Refund amount to buyer's available balance
          await tx.wallet.update({
            where: { id: buyerWallet.id },
            data: {
              available_for_withdraw: { increment: refundAmount },
            },
          });

          // Create a transaction record for the refund
          await tx.transaction.create({
            data: {
              user_id: order.order_user_id,
              wallet_id: buyerWallet.id,
              order_id: order.id,
              type: TransactionType.WALLET_REFUND,
              direction: TransactionDirection.CREDIT,
              amount: refundAmount,
              status: TransactionStatus.COMPLETED,
              reference_id: order.id,
              description: 'Refund for cancelled order',
            },
          });

          if (dispute) {
            await tx.orderDispute.update({
              where: { id: dispute.id },
              data: {
                status: DisputeStatus.ACCEPTED_BY_OPPONENT,
                buyer_refund_amount: refundAmount,
                updated_at: new Date(),
              },
            });
          }

          console.log(
            `Order ${order.id} cancelled by mutual agreement. Refund Processed.`,
          );
        } else if (response === 'rejected') {
          newStatus = 'in_progress';
          await tx.order.update({
            where: { id: order.id },
            data: {
              status: 'in_progress',
              has_previous_cancellation_attempt: true,
            },
          });

          if (dispute) {
            await tx.orderDispute.update({
              where: { id: dispute.id },
              data: {
                status: DisputeStatus.REJECTED_BY_OPPONENT,
                updated_at: new Date(),
              },
            });
          }
        }

        createDto.message_type = 'ORDER_CANCEL_RESPONSE';
        createDto.metadata = {
          ...createDto.metadata,
          response_status: response,
          new_order_status: newStatus,
          dispute_id: dispute ? dispute.id : undefined,
        };

        const data = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        await this.notificationService.createAndSendNotification({
          receiverId: receiverId,
          audience: NotificationAudience.ORDER,
          notificationType: NotificationType.ORDER_CANCEL_RESPONDED,
          referenceType: NotificationReferenceType.CONVERSATION,
          referenceId: createDto.conversation_id,
          title: `Cancellation ${response === 'accepted' ? 'Accepted' : 'Rejected'}`,
          text: `Your cancellation request was ${response}`,
          senderId: senderId,
          metadata: {
            order_id: order.id,
            dispute_id: dispute ? dispute.id : undefined,
            message_id: data.id,
          },
          emailSubject: 'Cancellation response',
          emailTemplate: 'notification-email',
        });

        return data;
      });
    } catch (error) {
      return {
        success: false,
        message: 'Unable to create message',
      };
    }
  }

  // create dispute message
  private async handleAdminDisputeMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      const sender = await this.prisma.user.findUnique({
        where: { id: senderId },
        select: { type: true },
      });

      if (!sender || sender.type !== 'admin') {
        throw new ForbiddenException(
          'Access Denied: Only admins can perform this action.',
        );
      }

      const conversation = await this.prisma.conversation.findUnique({
        where: { id: createDto.conversation_id, type: 'order_page' },
        include: { order: true },
      });

      if (!conversation?.order) {
        throw new NotFoundException('Order conversation not found.');
      }
      const order = conversation.order;

      if (order.status !== 'disputed') {
        throw new BadRequestException(
          `Admin action only allowed on 'disputed' orders. Current status: '${order.status}'.`,
        );
      }

      const { decision } = createDto.metadata || {};
      if (!['cancel_order', 'continue_order'].includes(decision)) {
        throw new BadRequestException(
          "Invalid admin decision. Must be 'cancel_order' or 'continue_order'.",
        );
      }

      if (!createDto.message && attachments.length === 0) {
        throw new BadRequestException(
          'Admin must provide a reason or verdict message.',
        );
      }

      return this.prisma.$transaction(async (tx) => {
        let newStatus: string;
        let finalBuyerRefundAmount: number | null = null;
        let finalSellerRefundAmount: number | null = null;

        // Find Active Escalated Dispute
        const dispute = await tx.orderDispute.findFirst({
          where: {
            order_id: order.id,
            status: DisputeStatus.ESCALATED_TO_ADMIN,
          },
        });

        if (decision === 'cancel_order') {
          newStatus = 'cancelled';
          const { buyer_amount, seller_amount } = createDto.metadata || {};

          let splitMetadata = {};
          let bAmt = 0;
          let sAmt = 0;
          if (buyer_amount !== undefined && seller_amount !== undefined) {
            const bPercent = Number(buyer_amount);
            const sPercent = Number(seller_amount);

            if (bPercent + sPercent > 100) {
              throw new BadRequestException('Split percentages exceed 100%.');
            }

            const totalAmount = Number(order.total);
            bAmt = (totalAmount * bPercent) / 100;
            sAmt = (totalAmount * sPercent) / 100;

            finalBuyerRefundAmount = bAmt;
            finalSellerRefundAmount = sAmt;

            splitMetadata = {
              buyer_refund_amount: bAmt,
              seller_earnings_amount: sAmt,
              split_dispute_resolution: true,
            };
          }

          await tx.order.update({
            where: { id: order.id },
            data: {
              status: OrderStatus.cancelled,
              order_completed_date: new Date(),
              clearance_status:
                buyer_amount !== undefined && seller_amount !== undefined
                  ? 'pending'
                  : 'released',
              payment_metadata: order.payment_metadata
                ? {
                  ...(order.payment_metadata as object),
                  ...splitMetadata,
                }
                : splitMetadata,
            },
          });

          // Make sure buyer and seller wallets exist
          const buyerWallet = await this.ensureWalletInTx(
            tx,
            order.order_user_id,
          );
          const sellerWallet = await this.ensureWalletInTx(
            tx,
            order.service_owner_id,
          );

          if (buyer_amount !== undefined && seller_amount !== undefined) {
            const bAmtDecimal = new Prisma.Decimal(bAmt);
            const sAmtDecimal = new Prisma.Decimal(sAmt);

            // 1. Process Buyer Refund Part
            if (bAmtDecimal.gt(0)) {
              await tx.wallet.update({
                where: { id: buyerWallet.id },
                data: { available_for_withdraw: { increment: bAmtDecimal } },
              });

              await tx.transaction.create({
                data: {
                  user_id: order.order_user_id,
                  wallet_id: buyerWallet.id,
                  order_id: order.id,
                  type: TransactionType.WALLET_REFUND,
                  direction: TransactionDirection.CREDIT,
                  amount: bAmtDecimal,
                  status: TransactionStatus.COMPLETED,
                  reference_id: order.id,
                  description: 'Partial refund for split dispute resolution',
                },
              });
            }

            // 2. Process Seller Earnings Part with Commission Cut
            if (sAmtDecimal.gt(0)) {
              const platformFeeConfig = await tx.platformFee.findFirst();
              const commissionPercent = Number(
                platformFeeConfig?.musician_platform_fee ?? 0,
              );
              const platformFeeAmount = (sAmt * commissionPercent) / 100;
              const sellerEarnings = sAmt - platformFeeAmount;

              const sellerEarnedDecimal = new Prisma.Decimal(sellerEarnings);
              const platformEarnedDecimal = new Prisma.Decimal(
                platformFeeAmount,
              );

              // Update seller statistics
              await tx.user.update({
                where: { id: order.service_owner_id },
                data: {
                  total_earnings: { increment: sellerEarnedDecimal },
                },
              });

              // Update seller's pending clearance
              await tx.wallet.update({
                where: { id: sellerWallet.id },
                data: { pending_clearance: { increment: sellerEarnedDecimal } },
              });

              // Update platform wallet
              let platformWallet = await tx.platformWallet.findFirst();
              if (!platformWallet) {
                platformWallet = await tx.platformWallet.create({ data: {} });
              }

              await tx.platformWallet.update({
                where: { id: platformWallet.id },
                data: {
                  pending_earnings: { increment: platformEarnedDecimal },
                },
              });

              // Create seller earnings transaction
              await tx.transaction.create({
                data: {
                  user_id: order.service_owner_id,
                  wallet_id: sellerWallet.id,
                  order_id: order.id,
                  type: TransactionType.ORDER_PAYMENT,
                  direction: TransactionDirection.CREDIT,
                  amount: sellerEarnedDecimal,
                  status: TransactionStatus.COMPLETED,
                  reference_id: order.id,
                  description: 'Partial earnings from split dispute resolution',
                },
              });

              // Create commission transaction
              if (platformFeeAmount > 0) {
                await tx.transaction.create({
                  data: {
                    user_id: order.service_owner_id,
                    order_id: order.id,
                    type: TransactionType.COMMISSION,
                    direction: TransactionDirection.CREDIT,
                    amount: platformEarnedDecimal,
                    status: TransactionStatus.COMPLETED,
                    reference_id: order.id,
                    description:
                      'Platform fee deducted from split dispute resolution',
                  },
                });
              }
            }
          } else {
            // Fallback: Default full refund to buyer
            const refundAmount = new Prisma.Decimal(order.total);
            finalBuyerRefundAmount = Number(order.total);
            finalSellerRefundAmount = 0;

            // Refund amount to buyer's available balance
            await tx.wallet.update({
              where: { id: buyerWallet.id },
              data: {
                available_for_withdraw: { increment: refundAmount },
              },
            });

            // Create a transaction record for the refund
            await tx.transaction.create({
              data: {
                user_id: order.order_user_id,
                wallet_id: buyerWallet.id,
                order_id: order.id,
                type: TransactionType.WALLET_REFUND,
                direction: TransactionDirection.CREDIT,
                amount: refundAmount,
                status: TransactionStatus.COMPLETED,
                reference_id: order.id,
                description:
                  'Refund for cancelled order by admin dispute resolution',
              },
            });
          }
        } else if (decision === 'continue_order') {
          newStatus = 'in_progress';
          await tx.order.update({
            where: { id: order.id },
            data: {
              status: 'in_progress',
            },
          });
        }

        if (dispute) {
          const disputeUpdateData: any = {
            status: DisputeStatus.RESOLVED_BY_ADMIN,
            updated_at: new Date(),
          };

          if (decision === 'cancel_order') {
            disputeUpdateData.buyer_refund_amount = finalBuyerRefundAmount;
            disputeUpdateData.seller_refund_amount = finalSellerRefundAmount;
          }

          await tx.orderDispute.update({
            where: { id: dispute.id },
            data: disputeUpdateData,
          });
        }

        const receiverId = conversation.creator_id;

        createDto.message_type = 'TEXT';

        createDto.metadata = {
          ...createDto.metadata,
          admin_action: decision,
          new_order_status: newStatus,
          is_admin_message: true,
          dispute_id: dispute ? dispute.id : undefined,
        };

        return this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );
      });
    } catch (error) {
      console.log(error);
      return {
        success: false,
        message: 'Unable to process admin dispute resolution.',
        error: error.message,
      };
    }
  }

  // create tip message
  private async handleTipMessage(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[] = [],
  ) {
    try {
      const { order, receiverId } = await this.validateSenderIsBuyer(
        senderId,
        createDto.conversation_id,
      );

      if (order.status !== 'completed') {
        throw new BadRequestException(
          'Tips can only be given for completed orders.',
        );
      }

      const existingTip = await this.prisma.tip.findFirst({
        where: {
          order_id: order.id,
          status: {
            not: 'FAILED',
          },
        },
      });

      if (existingTip) {
        throw new BadRequestException(
          'A tip has already been given for this order.',
        );
      }

      const { amount } = createDto.metadata || {};

      if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
        throw new BadRequestException('A valid tip amount is required.');
      }

      const senderUser = await this.prisma.user.findUnique({
        where: { id: senderId },
        select: { billing_id: true },
      });

      if (!senderUser?.billing_id) {
        throw new BadRequestException(
          'Stripe customer ID not found for the sender.',
        );
      }

      const baseAmount = Number(amount);
      const platformFeeConfig = await this.prisma.platformFee.findFirst();
      const artistFeePercent = Number(
        platformFeeConfig?.artist_platform_fee ?? 0,
      );
      const feeAmount = (baseAmount * artistFeePercent) / 100;
      const totalAmountToPay = baseAmount + feeAmount;

      const paymentIntent = await StripePayment.createPaymentIntent({
        amount: totalAmountToPay,
        currency: 'usd',
        customer_id: senderUser.billing_id,
        metadata: {
          payment_type: 'tip',
          order_id: order.id,
          order_number: order.order_number || '',
          sender_id: senderId,
          receiver_id: receiverId,
          service_owner_id: receiverId,
          order_user_id: senderId,
          tip_amount: String(amount),
        },
      });

      return this.prisma.$transaction(async (tx) => {
        const tip = await tx.tip.create({
          data: {
            amount: Number(amount),
            currency: 'USD',
            status: 'PENDING',
            order_id: order.id,
            sender_id: senderId,
            receiver_id: receiverId,
            transaction_id: paymentIntent.id,
          },
        });

        // Update payment intent with tip_id
        await StripePayment.updatePaymentIntent(paymentIntent.id, {
          metadata: { tip_id: tip.id },
        });

        createDto.metadata = {
          ...createDto.metadata,
          tip_id: tip.id,
          amount: tip.amount,
          currency: tip.currency,
          status: tip.status,
          client_secret: paymentIntent.client_secret,
        };

        const data = await this.createMessageRecord(
          senderId,
          createDto,
          attachments,
          receiverId,
          tx,
        );

        // await this.notificationService.createAndSendNotification({
        //   receiverId: receiverId,
        //   audience: NotificationAudience.EARNING,
        //   notificationType: NotificationType.ORDER_TIP_CREATED,
        //   referenceType: NotificationReferenceType.CONVERSATION,
        //   referenceId: createDto.conversation_id,
        //   title: 'Tip Received',
        //   text: `You received a tip of ${tip.amount}`,
        //   senderId: senderId,
        //   metadata: {
        //     order_id: order.id,
        //     tip_id: tip.id,
        //     amount: tip.amount,
        //     message_id: data.id,
        //   },
        //   emailSubject: 'You received a tip',
        //   emailTemplate: 'notification-email',
        // });

        return data;
      });
    } catch (error) {
      return {
        success: false,
        message: 'Unable to create tip message',
      };
    }
  }

  // private helper message create function
  private async createMessageRecord(
    senderId: string,
    createDto: CreateMessageDto,
    attachments: AttachmentDto[],
    receiverId: string,
    prismaClient: any = this.prisma,
  ) {
    const createdMessage = await prismaClient.message.create({
      data: {
        message: createDto.message,
        sender_id: senderId,
        receiver_id: receiverId,
        status: 'DELIVERED',
        conversation_id: createDto.conversation_id,
        message_type: createDto.message_type,
        metadata: createDto.metadata,
        attachments: {
          createMany: {
            data: attachments.map((att) => ({
              name: att.name,
              type: att.type,
              size: att.size,
              file: att.file,
            })),
          },
        },
      },
      // Use SELECT to shape the output directly from the database
      select: {
        id: true,
        message: true,
        created_at: true,
        status: true,
        conversation_id: true,
        message_type: true,
        type: true,
        metadata: true,
        is_read: true,
        read_at: true,
        sender: {
          select: {
            id: true,
            name: true,
            avatar: true,
            availability: true,
          },
        },
        receiver: {
          select: {
            id: true,
            availability: true,
          },
        },
        attachments: {
          select: {
            name: true,
            type: true,
            size: true,
            file: true,
          },
        },
      },
    });

    const formattedSender = {
      id: createdMessage.sender.id,
      name: createdMessage.sender.name,
      availability: createdMessage.sender.availability,
      avatar_url: createdMessage.sender.avatar
        ? SojebStorage.url(
          appConfig().storageUrl.avatar + createdMessage.sender.avatar,
        )
        : null,
    };

    const formattedAttachments = createdMessage.attachments.map((att) => ({
      name: att.name,
      type: att.type,
      size: att.size,
      file: att.file,
      file_url: SojebStorage.url(
        appConfig().storageUrl.message_attachment + att.file,
      ),
    }));

    // Construct the final lean object
    const finalMessageObject = {
      ...createdMessage,
      sender: formattedSender,
      attachments: formattedAttachments,
    };

    return finalMessageObject;
  }

  // private validate and find recever id
  private async validateConversationAndParticipant(
    conversationId: string,
    senderId: string,
  ) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId, type: 'order_page' },
      select: {
        id: true,
        participant_id: true,
        creator_id: true,
      },
    });

    if (!conversation) {
      throw new BadRequestException('Conversation not found');
    }

    const isUserPartOfConversation =
      conversation.creator_id === senderId ||
      conversation.participant_id === senderId;

    if (!isUserPartOfConversation) {
      return {
        success: false,
        message: 'Access Denied',
      };
    }

    const receiverId =
      conversation.creator_id === senderId
        ? conversation.participant_id
        : conversation.creator_id;

    const [sender, receiver] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: senderId },
        select: {
          id: true,
          deleted_at: true,
          member_status: true,
        },
      }),
      this.prisma.user.findUnique({
        where: { id: receiverId },
        select: {
          id: true,
          deleted_at: true,
          member_status: true,
        },
      }),
    ]);

    this.assertMessageUserAvailable(sender, 'Sender');
    this.assertMessageUserAvailable(receiver, 'Receiver');
    return { conversation, receiverId };
  }

  //Private seller validate function
  private async validateSenderIsSeller(
    senderId: string,
    conversationId: string,
  ) {
    // console.log('Validating seller with:', { senderId, conversationId });

    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId, type: 'order_page' },
      include: { order: true },
    });

    // Condition 1: Conversation does not exist
    if (!conversation) {
      throw new BadRequestException('Conversation not found');
    }

    // Condition 2: Conversation is not linked to an order
    if (!conversation.order) {
      throw new InternalServerErrorException(
        'Data Error: Conversation is not linked to an order.',
      );
    }

    // Condition 3: Sender is not the seller of the order
    if (senderId !== conversation.order.service_owner_id) {
      throw new ForbiddenException(
        'Access Denied: This action can only be performed by the seller.',
      );
    }

    // If all checks pass, return the required data.
    const receiverId = conversation.order.order_user_id;
    return { order: conversation.order, receiverId };
  }

  // Private buyer validate function
  private async validateSenderIsBuyer(
    senderId: string,
    conversationId: string,
  ) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId, type: 'order_page' },
      include: { order: true },
    });

    if (!conversation) {
      throw new BadRequestException('Conversation not found');
    }
    if (!conversation.order) {
      throw new InternalServerErrorException(
        'Conversation is not linked to an order.',
      );
    }

    if (senderId !== conversation.order.order_user_id) {
      throw new ForbiddenException(
        'Access Denied: This action can only be performed by the buyer.',
      );
    }

    // If the sender is the buyer, the receiver must be the seller.
    const receiverId = conversation.order.service_owner_id;
    return { order: conversation.order, receiverId };
  }

  // Private helper to validate participant and get order details
  private async validateOrderParticipant(
    senderId: string,
    conversationId: string,
  ) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId, type: 'order_page' },
      include: { order: true },
    });

    if (!conversation?.order) {
      throw new NotFoundException('Order conversation not found.');
    }

    const order = conversation.order;
    let receiverId: string;

    if (senderId === order.order_user_id) {
      receiverId = order.service_owner_id;
    } else if (senderId === order.service_owner_id) {
      receiverId = order.order_user_id;
    } else {
      throw new ForbiddenException('You are not a participant in this order.');
    }

    return { order, receiverId };
  }

  private async ensureWalletInTx(tx: Prisma.TransactionClient, userId: string) {
    const wallet = await tx.wallet.upsert({
      where: { user_id: userId },
      create: {
        user_id: userId,
        currency: 'usd',
        available_for_withdraw: new Prisma.Decimal(0),
        pending_clearance: new Prisma.Decimal(0),
        total_earnings: new Prisma.Decimal(0),
        total_withdrawal: new Prisma.Decimal(0),
      },
      update: {},
    });

    if (
      wallet.available_for_withdraw !== null &&
      wallet.pending_clearance !== null &&
      wallet.total_earnings !== null &&
      wallet.total_withdrawal !== null
    ) {
      return wallet;
    }

    return tx.wallet.update({
      where: { id: wallet.id },
      data: {
        available_for_withdraw:
          wallet.available_for_withdraw ?? new Prisma.Decimal(0),
        pending_clearance: wallet.pending_clearance ?? new Prisma.Decimal(0),
        total_earnings: wallet.total_earnings ?? new Prisma.Decimal(0),
        total_withdrawal: wallet.total_withdrawal ?? new Prisma.Decimal(0),
      },
    });
  }


  private assertMessageUserAvailable(user: any, label: string) {
    if (!user || user.deleted_at) {
      throw new BadRequestException(`${label} is not available`);
    }

    if (
      user.member_status === MemberStatus.Suspend ||
      user.member_status === MemberStatus.Ban
    ) {
      throw new BadRequestException(`${label} is not available`);
    }
  }

}
