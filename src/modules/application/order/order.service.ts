import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { StripePayment } from 'src/common/lib/Payment/stripe/StripePayment';
import { UpdateRequirementsDto } from './dto/update-requirements.dto';
import { ConversationService } from 'src/modules/chat/conversation/conversation.service';
import { DateHelper } from 'src/common/helper/date.helper';
import { TimeExtensionDto } from './dto/time-extension.dto';
import { SojebStorage } from 'src/common/lib/Disk/SojebStorage';
import appConfig from 'src/config/app.config';
import { FindAllOrdersDto } from './dto/find-all.dto';
import { customAlphabet } from 'nanoid';
import { OrderStatus, NotificationReferenceType, NotificationType, ServiceStatus, MemberStatus } from '@prisma/client';
import { NotificationAudience, NotificationService } from 'src/modules/application/notification/notification.service';

@Injectable()
export class OrderService {
  private static readonly UNLIMITED_REVISIONS = -1;
  nanoid: () => string;
  constructor(
    private prisma: PrismaService,
    private conversationService: ConversationService,
    private readonly notificationService: NotificationService,
  ) {
    const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    this.nanoid = customAlphabet(alphabet, 10);
  }

  private parseRevisionCount(
    value: string | null | undefined,
    packageName: string,
  ) {
    const normalizedValue = value?.trim() ?? '0';

    if (normalizedValue.toLowerCase() === 'unlimited') {
      return OrderService.UNLIMITED_REVISIONS;
    }

    const revisions = Number.parseInt(normalizedValue, 10);

    if (!Number.isFinite(revisions)) {
      throw new BadRequestException(
        `The ${packageName} package revision count must be a whole number or 'Unlimited'.`,
      );
    }

    return revisions;
  }

  async create(createOrderDto: CreateOrderDto) {
    // 1. Fetch the service and validate
    const service = await this.prisma.service.findUnique({
      where: { id: createOrderDto.service_id },
    });
    if (!service) throw new NotFoundException('Service not found');

    if (
      service.publish !== true ||
      service.disable === true ||
      service.status !== ServiceStatus.Active
    ) {
      throw new BadRequestException('Service is not available');
    }

    // 2. Determine package details
    const pkg = createOrderDto.package_name.toLowerCase();
    let price = 0,
      delivery_time = '',
      revisions = 0;
    if (pkg === 'basic') {
      price = service.basic_price ?? 0;
      delivery_time = service.basic_delivery_time ?? '';
      revisions = this.parseRevisionCount(
        service.basic_number_of_revisions,
        'basic',
      );
    } else if (pkg === 'standard') {
      price = service.standard_price ?? 0;
      delivery_time = service.standard_delivery_time ?? '';
      revisions = this.parseRevisionCount(
        service.standard_number_of_revisions,
        'standard',
      );
    } else if (pkg === 'premium') {
      price = service.premium_price ?? 0;
      delivery_time = service.premium_delivery_time ?? '';
      revisions = this.parseRevisionCount(
        service.premium_number_of_revisions,
        'premium',
      );
    } else {
      throw new BadRequestException('Invalid package name');
    }

    // 3. Calculate subtotal (base price * quantity)
    const track_quantity = createOrderDto.quantity || 1;
    let subtotal = price * track_quantity;

    // 4. Handle extra services (from service.extra_services array)
    let extra_services = [];
    let extra_services_total = 0;

    if (createOrderDto.extra_services?.length && service.extra_services) {
      // Parse service.extra_services if it's a JSON string
      const availableExtras =
        typeof service.extra_services === 'string'
          ? JSON.parse(service.extra_services) // Parse if it's a string
          : service.extra_services; // Use as is if it's already an array

      // Iterate over the extra_services selected by the user
      for (const extraService of createOrderDto.extra_services) {
        // Find matching extra service from the available services
        const found = availableExtras.find(
          (e: any) => e.title === extraService.title,
        );
        if (found) {
          // If found, add it to the extra_services array and accumulate the total amount
          extra_services.push(found);
          extra_services_total += Number(found.amount) || 0;
        }
      }
    }

    subtotal += extra_services_total;

    // 5. Calculate service fee and tax (example: 10% fee, 5% tax)
    const service_fee = 0; // +(subtotal * 0.1).toFixed(2);
    const tax = 0; // +(subtotal * 0.05).toFixed(2);
    const total = +(subtotal + service_fee + tax).toFixed(2);

    // 6. Get users (order placer and service owner)
    const order_user = await this.prisma.user.findUnique({
      where: { id: createOrderDto.order_user_id },
    });
    if (!order_user) throw new NotFoundException('Order user not found');

       if (
      order_user.deleted_at ||
      order_user.member_status === MemberStatus.Suspend ||
      order_user.member_status === MemberStatus.Ban
    ) {
      throw new BadRequestException('Order user account is not available');
    }

    const service_owner = await this.prisma.user.findUnique({
      where: { id: service.user_id },
    });
    if (!service_owner) throw new NotFoundException('Service owner not found');

    if (
      service_owner.deleted_at ||
      service_owner.member_status === MemberStatus.Suspend ||
      service_owner.member_status === MemberStatus.Ban
    ) {
      throw new BadRequestException('Service is not available');
    }

    // 7. Create Stripe PaymentIntent and get client_secret
    // const paymentIntent = await StripePayment.createPaymentIntent({
    //   amount: total,
    //   currency: 'usd',
    //   customer_id: order_user.billing_id, // Make sure user has Stripe customer id
    //   metadata: {
    //     order_user_id: order_user.id,
    //     service_owner_id: service_owner.id,
    //     service_id: service.id,
    //     package_name: pkg,
    //   },
    // });

    // const balanceTransactions = await StripePayment.getBalanceTransaction(paymentIntent.latest_charge)

    // 8. Create order in DB
    const order = await this.prisma.order.create({
      data: {
        order_number: this.nanoid(),
        service_owner_id: service_owner.id,
        order_user_id: order_user.id,
        package_name: pkg,
        price,
        delivery_time,
        revisions,
        track_quantity,
        extra_services,
        subtotal,
        service_fee,
        tax,
        total,
        service_id: service.id,
        platform_fee: Number(
          (await this.prisma.platformFee.findFirst())?.musician_platform_fee ||
          0,
        ),
        // Optionally store paymentIntent.id for later reference
        // payment_intent_id: paymentIntent.id,
      },
    });

    // console.log(order);

    // 9. Return order and Stripe client_secret
    return {
      order,
      // client_secret: paymentIntent.client_secret,
      // balanceTransactions,
    };
  }

  // async findAll(userId: string, findAllOrdersDto: FindAllOrdersDto) {
  //   const { user_id, status, limit, page } = findAllOrdersDto;
  //   const where = {
  //     OR: [{ order_user_id: user_id }, { service_owner_id: user_id }],
  //   };
  //   if (status) {
  //     where['status'] = status;
  //   }

  //   const orders = await this.prisma.order.findMany({
  //     where,
  //     skip: (page - 1) * limit,
  //     take: limit,
  //   });

  //   // count total orders
  //   const total = await this.prisma.order.count({ where });

  //   return {
  //     success: true,
  //     data: orders,
  //     pagination: {
  //       totalOrders: total,
  //       currentPage: page,
  //       limit,
  //       totalPages: Math.ceil(total / limit),
  //       hasNextPage: page * limit < total,
  //       hasPreviousPage: page > 1,
  //     },
  //   };
  // }

  async getPendingRequirements(userId: string) {
    // get orders where is_requirements_pending is true and order_user_id is the userId
    const orders = await this.prisma.order.findMany({
      where: {
        OR: [{ order_user_id: userId }, { service_owner_id: userId }],
        is_requirements_pending: true,
        payment_status: 'completed',
      },
      select: {
        id: true,
        package_name: true,
        price: true,
        created_at: true,
        is_requirements_pending: true,
        total: true,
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
        service: {
          select: {
            id: true,
            thumbnails: true,
            title: true,
          },
        },
      },
    });

    orders.forEach((order) => {
      if (order.service.thumbnails?.length) {
        order.service['thumbnails_urls'] = order.service.thumbnails.map(
          (thumb) => {
            return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
          },
        );
      } else {
        order.service['thumbnails_urls'] = [];
      }
    });

    // add avatar url
    orders.forEach((order) => {
      if (order.order_user.avatar) {
        order.order_user['avatar_url'] = SojebStorage.url(
          appConfig().storageUrl.avatar + order.order_user.avatar,
        );
      }
      if (order.user.avatar) {
        order.user['avatar_url'] = SojebStorage.url(
          appConfig().storageUrl.avatar + order.user.avatar,
        );
      }
    });

    return {
      success: true,
      message: 'Pending requirements retrieved successfully',
      data: orders,
    };
  }

  async getPendingRequirementsById(order_id: string, user_id: string) {
    // get order where is_requirements_pending is true and order_user_id is the userId
    const order = await this.prisma.order.findUnique({
      where: {
        id: order_id,
        OR: [{ order_user_id: user_id }, { service_owner_id: user_id }],
        is_requirements_pending: true,
        payment_status: 'completed',
      },
      select: {
        id: true,
        package_name: true,
        price: true,
        created_at: true,
        is_requirements_pending: true,
        total: true,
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
        service: {
          select: {
            id: true,
            thumbnails: true,
            title: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.service.thumbnails?.length) {
      order.service['thumbnails_urls'] = order.service.thumbnails.map(
        (thumb) => {
          return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
        },
      );
    } else {
      order.service['thumbnails_urls'] = [];
    }

    // add avatar url
    if (order.order_user.avatar) {
      order.order_user['avatar_url'] = SojebStorage.url(
        appConfig().storageUrl.avatar + order.order_user.avatar,
      );
    }
    if (order.user.avatar) {
      order.user['avatar_url'] = SojebStorage.url(
        appConfig().storageUrl.avatar + order.user.avatar,
      );
    }

    return {
      success: true,
      message: 'Pending requirements retrieved successfully',
      data: order,
    };
  }

  async getPaymentIntent(order_id: string) {
    // 1. Retrieve the order details from the database using the orderId
    const order = await this.prisma.order.findUnique({
      where: { id: order_id },
      include: {
        service: true, // Include related service details
        order_user: true, // Include user (order placer) details
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.payment_status == 'completed') {
      throw new BadRequestException('Payment already complated');
    }

    // 2. Fetch the service and order user details
    const service = order.service;
    const orderUser = order.order_user;

    // 3. Ensure the total amount is provided in the order
    const total = order.total;

    if (!total || total <= 0) {
      throw new BadRequestException('Invalid total amount');
    }
    if (!orderUser.billing_id) {
      const customer = await StripePayment.createCustomer({
        user_id: orderUser.id,
        email: orderUser.email,
        name: orderUser.name,
      });
      // update user with billing_id
      await this.prisma.user.update({
        where: { id: orderUser.id },
        data: {
          billing_id: customer.id,
        },
      });

      orderUser.billing_id = customer.id;
    }

    // 4. Create a Stripe PaymentIntent using the total from the order
    const paymentIntent = await StripePayment.createPaymentIntent({
      amount: total, // Convert amount to cents
      currency: 'usd',
      customer_id: orderUser.billing_id, // Ensure the user has a Stripe customer ID
      metadata: {
        payment_type: 'order',
        order_id: order.id,
        order_number: order.order_number || '',
        order_user_id: order.order_user_id,
        service_owner_id: service.user_id,
        service_id: service.id,
        package_name: order.package_name,
        total: String(order.total),
        delivery_time: order.delivery_time || '',
      },
    });

    // console.log(paymentIntent)

    // 5. Retrieve the balance transaction (if needed)
    // const balanceTransactions = await StripePayment.getBalanceTransaction(paymentIntent.id);

    // 6. update order
    await this.prisma.order.update({
      where: { id: order_id },
      data: {
        payment_intent_id: paymentIntent.id,
      },
    });

    // 7. Return the PaymentIntent details along with the balance transaction
    return {
      success: true,
      message: 'Client secret retrieved successfully',
      data: {
        // order,
        client_secret: paymentIntent.client_secret,
        // balanceTransactions,
      },
    };
  }

  /**
   * This function will update requirements while payment is completed
   * @returns
   */

  async updateRequirements(updateRequirementsDto: UpdateRequirementsDto) {
    try {
      // console.log(
      //   await this.prisma.order.findFirst({
      //     where: {
      //       id: updateRequirementsDto.order_id,
      //       order_user_id: updateRequirementsDto.user_id,
      //       is_requirements_pending: true,
      //     },
      //   }),
      // );

      const order = await this.prisma.order.findFirst({
        where: {
          id: updateRequirementsDto.order_id,
          order_user_id: updateRequirementsDto.user_id,
          is_requirements_pending: true,
        },
      });

      if (!order) throw new NotFoundException('Order not found');

      const calculated_delivery_time = DateHelper.calculateDateFromString(order.delivery_time)
      await this.prisma.order.update({
        where: {
          id: updateRequirementsDto.order_id,
          order_user_id: updateRequirementsDto.user_id,
          is_requirements_pending: true,
        },
        data: {
          is_requirements_pending: false,
          project_brief: updateRequirementsDto.project_brief,
          upload_reference_tracks:
            updateRequirementsDto.upload_reference_tracks,
          calculated_delivery_date: calculated_delivery_time
        },
      });

      // await this.conversationService.create({
      //   creator_id: order.order_user_id,
      //   participant_id: order.service_owner_id,
      //   order_id: order.id
      // })

      await this.notificationService.createAndSendNotification({
        receiverId: order.service_owner_id,
        audience: NotificationAudience.ORDER,
        notificationType: NotificationType.ORDER_REQUIREMENTS_SUBMITTED,
        referenceType: NotificationReferenceType.ORDER,
        referenceId: order.id,
        title: 'New Requirements Submitted',
        text: 'Buyer has submitted requirements for the order',
        senderId: updateRequirementsDto.user_id,
        metadata: {
          order_id: order.id,
        },
        emailSubject: 'New requirements submitted',
        emailTemplate: 'notification-email',
      });

      return {
        success: true,
        message: 'Requirements updated',
      };
    } catch (error) {
      // console.log(error)

      throw new NotFoundException('Order not found');
    }
  }

  // Check if the user is the seller or the buyer
  private async checkUserRole(
    orderId: string,
    userId: string,
    role: 'buyer' | 'seller',
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (role === 'seller' && order.service_owner_id !== userId) {
      throw new ForbiddenException('You are not the seller for this order.');
    }

    if (role === 'buyer' && order.order_user_id !== userId) {
      throw new ForbiddenException('You are not the buyer for this order.');
    }

    return order;
  }

  // Seller requests a time extension
  async requestTimeExtension(
    orderId: string,
    userId: string,
    timeExtensionDto: TimeExtensionDto,
  ) {
    const order = await this.checkUserRole(orderId, userId, 'seller');

    if (
      order.is_time_extension_requested &&
      new Date(order.time_extension_new_deadline) >= new Date()
    ) {
      throw new ForbiddenException(
        'Time extension has already been requested for this order.',
      );
    }

    const extends_time = await DateHelper.calculateExtendedDeliveryDate(
      order.calculated_delivery_date,
      timeExtensionDto.extends,
    );

    // Create an entry in the time extension history
    const extension = await this.prisma.timeExtension.create({
      data: {
        order_id: order.id,
        requested_by: order.service_owner_id, // Assuming seller is requesting
        reason: timeExtensionDto.reason,
        new_deadline: extends_time,
      } as any,
    });



    // // Update the order status to reflect the request
    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        is_time_extension_requested: true, // Flag the request in the order
        time_extension_new_deadline: extends_time,
      },
    });

    await this.notificationService.createAndSendNotification({
      receiverId: order.order_user_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_TIME_EXTENSION_REQUESTED,
      referenceType: NotificationReferenceType.ORDER,
      referenceId: order.id,
      title: 'Time Extension Requested',
      text: 'Seller requested additional time for the order',
      senderId: userId,
      metadata: {
        order_id: order.id,
        extension_id: extension.id,
      },
      emailSubject: 'Time extension requested',
      emailTemplate: 'notification-email',
    });
    return {
      success: true,
      message: 'Time extension requested',
    };
  }

  // Buyer approves the time extension
  async approveTimeExtension(
    orderId: string,
    userId: string,
    time_extension_id: string,
  ) {
    const order = await this.checkUserRole(orderId, userId, 'buyer');

    if (!order.is_time_extension_requested) {
      throw new ForbiddenException('No time extension request found.');
    }

    const existingTimeExtension = await this.prisma.timeExtension.findUnique({
      where: { id: time_extension_id },
    });

    // Check if already processed
    if (existingTimeExtension.status !== 'pending') {
      throw new ConflictException(
        `Time extension request has already been ${existingTimeExtension.status}. ` +
        `Approval date: ${existingTimeExtension.approval_date}`,
      );
    }

    // Check if deadline is valid
    const proposedDeadline = new Date(existingTimeExtension.new_deadline);
    const currentDate = new Date();

    if (proposedDeadline < currentDate) {
      throw new BadRequestException(
        `Proposed deadline (${proposedDeadline.toISOString()}) ` +
        `has already passed. Current time: ${currentDate.toISOString()}`,
      );
    }

    // Find the pending time extension request
    const timeExtension = await this.prisma.timeExtension.update({
      where: { id: time_extension_id }, // Find the pending request
      data: {
        status: 'approved', // Mark as approved
        approval_date: new Date(), // Add approval date
        updated_by: userId,
      },
    });

    // Update the order with the new deadline
    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        is_time_extension_requested: false,
        time_extension_new_deadline: null,
        calculated_delivery_date: timeExtension.new_deadline,
      },
    });

    await this.notificationService.createAndSendNotification({
      receiverId: order.service_owner_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_TIME_EXTENSION_RESPONDED,
      referenceType: NotificationReferenceType.ORDER,
      referenceId: order.id,
      title: 'Time Extension Approved',
      text: 'Buyer approved the time extension request',
      senderId: userId,
      metadata: {
        order_id: order.id,
        extension_id: timeExtension.id,
        response: 'approved',
      },
      emailSubject: 'Time extension approved',
      emailTemplate: 'notification-email',
    });
    return {
      success: true,
      message: 'Time extension approved',
    };
  }

  // Buyer rejects the time extension
  async rejectTimeExtension(
    orderId: string,
    userId: string,
    time_extension_id: string,
  ) {
    // Update the time extension history with rejection status
    const timeExtension = await this.prisma.timeExtension.update({
      where: { id: time_extension_id, status: 'pending' }, // Find the pending request
      data: {
        status: 'rejected', // Reject the extension
        approval_date: new Date(), // Add approval date
        updated_by: userId,
      },
    });

    // // Update the order's status to reflect rejection
    const order = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        is_time_extension_requested: false,
        time_extension_new_deadline: null,
      },
    });

    await this.notificationService.createAndSendNotification({
      receiverId: order.service_owner_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_TIME_EXTENSION_RESPONDED,
      referenceType: NotificationReferenceType.ORDER,
      referenceId: order.id,
      title: 'Time Extension Rejected',
      text: 'Buyer rejected the time extension request',
      senderId: userId,
      metadata: {
        order_id: order.id,
        extension_id: timeExtension.id,
        response: 'rejected',
      },
      emailSubject: 'Time extension rejected',
      emailTemplate: 'notification-email',
    });
    return {
      success: true,
      message: 'Time extension rejected',
    };
  }

  // Seller delivers the order (upload files, update history)
  async deliverOrder(
    orderId: string,
    userId: string,
    files: Express.Multer.File[],
  ) {
    // const order = await this.checkUserRole(orderId, userId, 'seller');
    // // Upload files and get URLs or paths
    // const uploadedFiles = await this.fileService.uploadFiles(files);
    // // Save the delivery to the history
    // const delivery = await this.prisma.deliveryRevisionHistory.create({
    //   data: {
    //     orderId: order.id,
    //     type: 'delivery',
    //     status: 'delivered', // Update status to delivered
    //     files: uploadedFiles, // Link uploaded files
    //   },
    // });
    // // Update the order status
    // const updatedOrder = await this.prisma.order.update({
    //   where: { id: orderId },
    //   data: {
    //     status: 'delivered', // Mark the order as delivered
    //     escrow_status: 'held', // Funds are still in escrow
    //   },
    // });
    // return { updatedOrder, delivery };
  }

  // Buyer requests revisions (update history and status)
  async requestRevisions(
    orderId: string,
    userId: string,
    files: Express.Multer.File[],
    notes: string,
  ) {
    // const order = await this.checkUserRole(orderId, userId, 'buyer');
    // // Upload revision files and get URLs or paths
    // const uploadedFiles = await this.fileService.uploadFiles(files);
    // // Save the revision to the history
    // const revision = await this.prisma.deliveryRevisionHistory.create({
    //   data: {
    //     orderId: order.id,
    //     type: 'revision',
    //     status: 'revision_requested', // Status is "revision_requested"
    //     files: uploadedFiles, // Link uploaded revision files
    //     notes, // Optional notes from the buyer
    //   },
    // });
    // // Update the order status
    // const updatedOrder = await this.prisma.order.update({
    //   where: { id: orderId },
    //   data: {
    //     status: 'revision_requested', // Update order status
    //   },
    // });
    // return { updatedOrder, revision };
  }

  // Approve delivery or revision (release funds)
  async approveDeliveryOrRevision(orderId: string, userId: string) {
    const order = await this.checkUserRole(orderId, userId, 'buyer');

    const orderUpdated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'completed', // Mark the order as completed
        // escrow_status: 'released', // Release funds
        // escrow_release_date: new Date(), // Mark the date funds were released
      },
    });

    await this.notificationService.createAndSendNotification({
      receiverId: order.service_owner_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_DELIVERY_ACCEPTED,
      referenceType: NotificationReferenceType.ORDER,
      referenceId: order.id,
      title: 'Delivery Accepted',
      text: 'Buyer accepted the delivery',
      senderId: userId,
      metadata: {
        order_id: order.id,
      },
      emailSubject: 'Delivery accepted',
      emailTemplate: 'notification-email',
    });

    return orderUpdated;
  }

  async findOne(id: string, user_id) {
    const order = await this.prisma.order.findUnique({
      where: {
        id,
        OR: [{ order_user_id: user_id }, { service_owner_id: user_id }],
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
            description: true,
            thumbnails: true,
            audio_demos: true,
            basic_hq_audio: true,
            basic_backing_track_sync: true,
            basic_priority_support: true,
            standard_hq_audio: true,
            standard_backing_track_sync: true,
            standard_priority_support: true,
            premium_hq_audio: true,
            premium_backing_track_sync: true,
            premium_priority_support: true,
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
        disputes: {
          select: {
            id: true,
            requested_by_id: true,
            requested_by: {
              select: {
                type: true,
              },
            },
            status: true,
            created_at: true,
            dispute_number: true,
          },
        },
      },
    });

    if (!order) throw new NotFoundException('Order not found');

    if (order.package_name === 'basic') {
      delete order.service.standard_hq_audio;
      delete order.service.standard_backing_track_sync;
      delete order.service.standard_priority_support;
      delete order.service.premium_hq_audio;
      delete order.service.premium_backing_track_sync;
      delete order.service.premium_priority_support;
    } else if (order.package_name === 'standard') {
      delete order.service.basic_hq_audio;
      delete order.service.basic_backing_track_sync;
      delete order.service.basic_priority_support;
      delete order.service.premium_hq_audio;
      delete order.service.premium_backing_track_sync;
      delete order.service.premium_priority_support;
    } else if (order.package_name === 'premium') {
      delete order.service.basic_hq_audio;
      delete order.service.basic_backing_track_sync;
      delete order.service.basic_priority_support;
      delete order.service.standard_hq_audio;
      delete order.service.standard_backing_track_sync;
      delete order.service.standard_priority_support;
    }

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

  update(id: number, updateOrderDto: UpdateOrderDto) {
    return `This action updates a #${id} order`;
  }

  remove(id: number) {
    return `This action removes a #${id} order`;
  }

  async testTime(order_id: string) {
    try {
      const order = await this.prisma.order.findUnique({
        where: { id: order_id },
      });
      console.log(order.delivery_time);
      const testTime = DateHelper.calculateDateFromString(order.delivery_time);

      return {
        delivery_time: order.delivery_time,
        testTime,
        cal: order.calculated_delivery_date,
      };
    } catch (error) {
      console.log(error);
    }
  }

  //  ------------ earning overview ------------
  async earningOverview(userId: string) {
    // available for withdraw
    const wallet = await this.prisma.wallet.findUnique({
      where: {
        user_id: userId,
      },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');
    const availableForWithdraw = wallet?.available_for_withdraw || 0;
    // total withdrawal
    const totalWithdrawal = wallet?.total_withdrawal || 0;
    // total earnings,
    const totalEarnings = wallet?.total_earnings || 0;
    // pending clearance
    const pendingClearance = wallet?.pending_clearance || 0;

    // in progress order amount
    const inProgressOrders = await this.prisma.order.findMany({
      where: {
        service_owner_id: userId,
        status: 'in_progress',
        payment_status: 'completed',
      },
    });
    const inProgressOrderAmount = inProgressOrders.reduce(
      (acc, order) => acc + order.total,
      0,
    );

    return {
      success: true,
      data: {
        availableForWithdraw: +availableForWithdraw.toFixed(2),
        totalWithdrawal: +totalWithdrawal.toFixed(2),
        pendingClearance: +pendingClearance.toFixed(2),
        inProgressOrderAmount: +inProgressOrderAmount.toFixed(2),
        totalEarnings: +totalEarnings.toFixed(2),
      },
    };
  }
  //  ------------ end earning overview ------------

  //  ------------ order history ------------
  async orderHistory(userId: string, page: number, limit: number) {
    const where = {
      OR: [{ service_owner_id: userId }, { order_user_id: userId }],
      status: {
        in: [OrderStatus.completed, OrderStatus.cancelled],
      },
    };

    const orders = await this.prisma.order.findMany({
      where,
      select: {
        id: true,
        order_number: true,
        created_at: true,
        updated_at: true,
        status: true,
        total: true,
        package_name: true,
        service: {
          select: {
            id: true,
            title: true,
            thumbnails: true,
          },
        },
        order_user: {
          select: {
            id: true,
            username: true,
            name: true,
            avatar: true,
            first_name: true,
            last_name: true,
          },
        },
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            first_name: true,
            last_name: true,
          },
        },
      },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: {
        updated_at: 'desc',
      },
    });

    // count total orders
    const total = await this.prisma.order.count({
      where,
    });

    const ordersWithUrls = orders.map((order) => {
      if (order.order_user?.avatar) {
        order.order_user['avatar_url'] = SojebStorage.url(
          appConfig().storageUrl.avatar + order.order_user.avatar,
        );
      } else {
        if (order.order_user) order.order_user['avatar_url'] = null;
      }

      if (order.service?.thumbnails?.length) {
        order.service['thumbnails_urls'] = order.service.thumbnails.map(
          (thumb) => {
            return SojebStorage.url(appConfig().storageUrl.attachment + thumb);
          },
        );
      } else {
        if (order.service) order.service['thumbnails_urls'] = [];
      }

      return order;
    });

    return {
      success: true,
      data: {
        orders: ordersWithUrls,
        pagination: {
          currentPage: page,
          limit,
          totalOrders: total,
          totalPages: Math.ceil(total / limit),
          hasNextPage: page * limit < total,
          hasPreviousPage: page > 1,
        },
      },
    };
  }
  //  ------------ end order history ------------





}
