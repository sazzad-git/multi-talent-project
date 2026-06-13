import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  WithdrawalStatus,
  TransactionDirection,
  TransactionStatus,
  TransactionType,
} from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { WalletQueryDto } from './dto/wallet-query.dto';
import { WalletWithdrawalQueryDto } from './dto/wallet-withdrawal-query.dto';
import { StripeService } from 'src/modules/payment/stripe/stripe.service';
import { customAlphabet } from 'nanoid';
import { DateHelper } from 'src/common/helper/date.helper';
import { ConversationService } from 'src/modules/chat/conversation/conversation.service';

import { NotificationAudience, NotificationService } from 'src/modules/application/notification/notification.service';
import { NotificationReferenceType, NotificationType } from '@prisma/client';


interface WalletMutationInput {
  userId: string;
  amount: number;
  type: TransactionType;
  referenceId?: string;
  description?: string;
}

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);
  nanoid: () => string;
  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeService: StripeService,
    private conversationService: ConversationService,
    private readonly notificationService: NotificationService,
  ) {
    const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    this.nanoid = customAlphabet(alphabet, 10);
  }

  /**
   * Ensure a wallet exists for the user and return the wallet record.
   */
  async getOrCreateWallet(userId: string) {
    this.validateUserId(userId);

    return this.prisma.wallet.upsert({
      where: { user_id: userId },
      create: {
        user_id: userId,
        currency: 'usd',
        available_for_withdraw: this.zeroDecimal(),
        pending_clearance: this.zeroDecimal(),
        total_earnings: this.zeroDecimal(),
        total_withdrawal: this.zeroDecimal(),
      },
      update: {},
    });
  }

  /**
   * Fetch a wallet by user id.
   */
  async getWalletByUser(userId: string) {
    this.validateUserId(userId);

    const wallet = await this.prisma.wallet.findUnique({
      where: { user_id: userId },
    });

    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    return wallet;
  }

  /**
   * Pay for an order using wallet balance.
   * Flow:
   * 1) Validate order and user ownership.
   * 2) Check wallet balance and debit available balance.
   * 3) Create a debit transaction with order reference.
   * 4) Update order payment status.
   *
   * Note: The actual order validation and update logic is not implemented here
   * and should be handled in the OrderService or similar module.
   */
  async payForOrder({ userId, orderId }: { userId: string, orderId: string }) {
    // Placeholder implementation - actual order validation and update logic needed
    this.validateUserId(userId);

    // 1) Validate order and ownership (not implemented)
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, order_user_id: userId },
      select: {
        id: true,
        order_user_id: true,
        total: true,
        payment_status: true,
        delivery_time: true,
        service_id: true,
        service_owner_id: true,
        order_number: true,
      },
    });

    if (!order) {
      throw new BadRequestException('Order not found');
    }

    if (order.payment_status === 'completed') {
      throw new BadRequestException('Order is already paid');
    }

    // update order status, payment status,
    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        payment_gateway: 'wallet',
        payment_date: new Date(),
        payment_status: 'completed',
        net_amount: new Prisma.Decimal(order.total).toFixed(2),
        calculated_delivery_date: DateHelper.calculateDateFromString(
          order?.delivery_time,
        ),
      },
    });

    await this.conversationService.create({
      creator_id: order?.order_user_id,
      participant_id: order?.service_owner_id,
      order_id: order?.id,
      service_id: order?.service_id,
    });

    // 2) Check wallet balance and debit (simplified example)
    await this.debitWallet({
      userId,
      amount: order.total,
      type: TransactionType.ORDER_PAYMENT,
      referenceId: orderId,
      description: `Payment for order ${orderId}`,
    });

    // 3) create notification for service owner and order user
    await this.notificationService.createAndSendNotification({
      receiverId: order.order_user_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_PLACED,
      referenceType: NotificationReferenceType.ORDER,
      referenceId: order.id,
      title: 'Order Placed Successfully',
      text: `Your order ${order.order_number || order.id} has been placed successfully`,
      senderId: order.order_user_id,
      metadata: {
        order_id: order.id,
        order_number: order.order_number,
        payment_gateway: 'wallet',
        total: order.total,
        receiver_role: 'buyer',
      },
      emailSubject: 'Order placed successfully',
      emailTemplate: 'notification-email',
    });

    await this.notificationService.createAndSendNotification({
      receiverId: order.service_owner_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_PLACED,
      referenceType: NotificationReferenceType.ORDER,
      referenceId: order.id,
      title: 'New Order Placed',
      text: `A new order ${order.order_number || order.id} has been placed`,
      senderId: order.order_user_id,
      metadata: {
        order_id: order.id,
        order_number: order.order_number,
        payment_gateway: 'wallet',
        total: order.total,
        receiver_role: 'seller',
      },
      emailSubject: 'You received a new order',
      emailTemplate: 'notification-email',
    });


    // 4) return true for successful payment
    return {
      success: true,
      message: 'Order paid successfully using wallet balance',
    };
  }

  /**
   * Credit wallet available balance and create a credit transaction entry.
   */
  async creditWallet(data: WalletMutationInput) {
    this.validateAmount(data.amount);

    const amountDecimal = this.toDecimal(data.amount);

    return this.prisma.$transaction(async (tx) => {
      const wallet = await this.ensureWalletInTx(tx, data.userId);

      const updatedWallet = await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          available_for_withdraw: { increment: amountDecimal },
          total_earnings: { increment: amountDecimal },
        },
      });

      const transaction = await tx.transaction.create({
        data: {
          user_id: data.userId,
          wallet_id: wallet.id,
          type: data.type,
          direction: TransactionDirection.CREDIT,
          amount: amountDecimal,
          status: TransactionStatus.COMPLETED,
          reference_id: data.referenceId,
          description: data.description,
        },
      });

      return { wallet: updatedWallet, transaction };
    });
  }

  /**
   * Debit wallet available balance and create a debit transaction entry.
   */
  async debitWallet(data: WalletMutationInput) {
    this.validateAmount(data.amount);

    const amountDecimal = this.toDecimal(data.amount);

    return this.prisma.$transaction(async (tx) => {
      const wallet = await this.ensureWalletInTx(tx, data.userId);
      const available = wallet.available_for_withdraw ?? this.zeroDecimal();

      if (available.lt(amountDecimal)) {
        throw new BadRequestException('Insufficient wallet balance');
      }

      const updatedWallet = await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          available_for_withdraw: { decrement: amountDecimal },
        },
      });

      const transaction = await tx.transaction.create({
        data: {
          user_id: data.userId,
          wallet_id: wallet.id,
          type: data.type,
          direction: TransactionDirection.DEBIT,
          amount: amountDecimal,
          status: TransactionStatus.COMPLETED,
          reference_id: data.referenceId,
          description: data.description,
        },
      });

      return { wallet: updatedWallet, transaction };
    });
  }

  /**
   * Move money from pending clearance to available-for-withdraw.
   */
  async moveToPendingClearance(userId: string, amount: number) {
    this.validateAmount(amount);

    const amountDecimal = this.toDecimal(amount);

    return this.prisma.$transaction(async (tx) => {
      const wallet = await this.ensureWalletInTx(tx, userId);
      const pending = wallet.pending_clearance ?? this.zeroDecimal();

      if (pending.lt(amountDecimal)) {
        throw new BadRequestException('Insufficient pending clearance balance');
      }

      const updatedWallet = await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          pending_clearance: { decrement: amountDecimal },
          available_for_withdraw: { increment: amountDecimal },
        },
      });

      const transaction = await tx.transaction.create({
        data: {
          user_id: userId,
          wallet_id: wallet.id,
          type: TransactionType.COMMISSION,
          direction: TransactionDirection.CREDIT,
          amount: amountDecimal,
          status: TransactionStatus.COMPLETED,
          description: 'Funds released from pending clearance',
        },
      });

      return { wallet: updatedWallet, transaction };
    });
  }

  /**
   * Add money to pending clearance and track transaction history.
   */
  async addPendingClearance(data: WalletMutationInput) {
    this.validateAmount(data.amount);

    const amountDecimal = this.toDecimal(data.amount);

    return this.prisma.$transaction(async (tx) => {
      const wallet = await this.ensureWalletInTx(tx, data.userId);

      const updatedWallet = await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          pending_clearance: { increment: amountDecimal },
          total_earnings: { increment: amountDecimal },
        },
      });

      const transaction = await tx.transaction.create({
        data: {
          user_id: data.userId,
          wallet_id: wallet.id,
          type: data.type,
          direction: TransactionDirection.CREDIT,
          amount: amountDecimal,
          status: TransactionStatus.COMPLETED,
          reference_id: data.referenceId,
          description: data.description ?? 'Amount added to pending clearance',
        },
      });

      return { wallet: updatedWallet, transaction };
    });
  }

  /**
   * Create a withdrawal request from application user side.
   *
   * Flow:
   * 1) Validate amount and wallet balance.
   * 2) Deduct available balance immediately (to reserve funds).
   * 3) Create a WithdrawalRequest with PENDING status.
   * 4) Create a PENDING wallet transaction linked by `reference_id`.
   * 5) If auto payout is enabled, process the created request immediately.
   */
  async requestWithdrawal(userId: string, amount: number) {
    this.validateAmount(amount);
    const withdrawalAmount = this.toDecimal(amount);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        type: true,
        stripe_account_id: true,
        onboarding_completed: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.onboarding_completed && !user.stripe_account_id) {
      throw new BadRequestException(
        'User onboarding is not completed. Please complete onboarding to request withdrawal.',
      );
    }

    if (!user.onboarding_completed && user.stripe_account_id) {
      const onboardingCompleted =
        await this.stripeService.isOnBoardingCompleted(user.stripe_account_id);

      if (!onboardingCompleted) {
        throw new BadRequestException(
          'User onboarding is not completed. Please complete onboarding to request withdrawal.',
        );
      } else {
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            onboarding_completed: true,
          },
        });
      }
    }

    const platformFee = await this.prisma.platformFee.findFirst();

    const minimumWithdrawal = new Prisma.Decimal(
      platformFee?.minimum_withdrawal_amount ?? 0,
    );

    if (minimumWithdrawal.gt(0) && withdrawalAmount.lt(minimumWithdrawal)) {
      throw new BadRequestException(
        `Minimum withdrawal amount is ${minimumWithdrawal.toString()}`,
      );
    }

    const withdrawalRequest = await this.prisma.$transaction(async (tx) => {
      const wallet = await this.ensureWalletInTx(tx, userId);
      const available = wallet.available_for_withdraw ?? this.zeroDecimal();

      if (available.lt(withdrawalAmount)) {
        throw new BadRequestException('Insufficient wallet balance');
      }

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          available_for_withdraw: { decrement: withdrawalAmount },
        },
      });

      // generate unique request id for external reference and idempotency
      const request = await tx.withdrawalRequest.create({
        data: {
          user_id: userId,
          request_id: this.nanoid(),
          amount: withdrawalAmount,
          status: WithdrawalStatus.PENDING,
        },
      });

      await tx.transaction.create({
        data: {
          user_id: userId,
          wallet_id: wallet.id,
          type: TransactionType.WALLET_WITHDRAW,
          direction: TransactionDirection.DEBIT,
          amount: withdrawalAmount,
          status: TransactionStatus.PENDING,
          reference_id: request.id,
          description: 'Wallet withdrawal request created',
        },
      });

      return request;
    });

    let processing = null;
    if (platformFee?.auto_payout) {
      processing = await this.processRequest(withdrawalRequest.id);
    }

    if (processing?.success === true) {
      // update response widhdrawal request with payout details
      withdrawalRequest.status = processing.data.status as WithdrawalStatus;
      withdrawalRequest.processed_at = processing.data.processed_at;
    }

    return {
      success: true,
      message: 'Withdrawal request created successfully',
      data: withdrawalRequest,
    };
  }

  /**
   * Process one withdrawal request by id.
   *
   * Flow:
   * 1) Validate request state.
   * 2) Transfer payout to Stripe connected account.
   * 3) Mark request and linked transaction as completed.
   * 4) Increment wallet total_withdrawal.
   *
   * Any failure throws and rolls back database updates in this transaction.
   */
  async processRequest(requestId: string) {
    try {
      if (!requestId) {
        throw new BadRequestException('requestId is required');
      }

      const request = await this.prisma.$transaction(async (tx) => {
        const existingRequest = await tx.withdrawalRequest.findUnique({
          where: { id: requestId },
        });

        if (!existingRequest) {
          throw new NotFoundException('Withdrawal request not found');
        }

        if (existingRequest.status === WithdrawalStatus.COMPLETED) {
          throw new BadRequestException(
            'Withdrawal request is already completed',
          );
        }

        if (
          existingRequest.status === WithdrawalStatus.REJECTED ||
          existingRequest.status === WithdrawalStatus.FAILED
        ) {
          throw new BadRequestException(
            `Cannot process a ${existingRequest.status.toLowerCase()} request`,
          );
        }

        if (existingRequest.status === WithdrawalStatus.PENDING) {
          const promoted = await tx.withdrawalRequest.updateMany({
            where: {
              id: existingRequest.id,
              status: WithdrawalStatus.PENDING,
            },
            data: {
              status: WithdrawalStatus.PROCESSING,
            },
          });

          if (!promoted.count) {
            throw new BadRequestException(
              'Withdrawal request was updated by another process',
            );
          }
        }

        const processingRequest = await tx.withdrawalRequest.findUnique({
          where: { id: requestId },
        });

        if (!processingRequest) {
          throw new NotFoundException('Withdrawal request not found');
        }

        if (processingRequest.status !== WithdrawalStatus.PROCESSING) {
          throw new BadRequestException(
            'Only processing withdrawals can be completed',
          );
        }

        return processingRequest;
      });

      const payoutAmount = request.amount;

      if (payoutAmount.lte(0)) {
        throw new BadRequestException('Invalid payout amount');
      }

      let transfer: Awaited<ReturnType<StripeService['transfer']>> | null =
        null;

      try {
        transfer = await this.stripeService.transfer({
          userId: request.user_id,
          amount: payoutAmount.toNumber(),
          currency: 'usd',
          description: `Withdrawal payout for request ${request.id}`,
          metadata: {
            withdrawal_request_id: request.id,
            user_id: request.user_id,
            payout_type: 'wallet_withdrawal',
          },
        });
      } catch (error) {
        await this.prisma.$transaction(async (tx) => {
          const latestRequest = await tx.withdrawalRequest.findUnique({
            where: { id: request.id },
          });

          if (!latestRequest) {
            throw new NotFoundException('Withdrawal request not found');
          }

          if (latestRequest.status === WithdrawalStatus.COMPLETED) {
            throw new BadRequestException(
              'Withdrawal request is already completed',
            );
          }

          if (
            latestRequest.status === WithdrawalStatus.FAILED ||
            latestRequest.status === WithdrawalStatus.REJECTED
          ) {
            return latestRequest;
          }

          const wallet = await this.ensureWalletInTx(tx, latestRequest.user_id);

          await tx.wallet.update({
            where: { id: wallet.id },
            data: {
              available_for_withdraw: { increment: latestRequest.amount },
            },
          });

          await tx.transaction.updateMany({
            where: {
              reference_id: latestRequest.id,
              type: TransactionType.WALLET_WITHDRAW,
              status: TransactionStatus.PENDING,
            },
            data: {
              status: TransactionStatus.FAILED,
              description: 'Wallet withdrawal failed during Stripe transfer',
            },
          });

          await tx.transaction.create({
            data: {
              user_id: latestRequest.user_id,
              wallet_id: wallet.id,
              type: TransactionType.WALLET_REFUND,
              direction: TransactionDirection.CREDIT,
              amount: latestRequest.amount,
              status: TransactionStatus.REFUNDED,
              reference_id: latestRequest.id,
              description: `Refund for failed withdrawal ${latestRequest.id}`,
            },
          });

          return tx.withdrawalRequest.update({
            where: { id: latestRequest.id },
            data: {
              status: WithdrawalStatus.FAILED,
              processed_at: new Date(),
            },
          });
        });

        throw error;
      }

      const completed = await this.prisma.$transaction(async (tx) => {
        const wallet = await this.ensureWalletInTx(tx, request.user_id);

        await tx.wallet.update({
          where: { id: wallet.id },
          data: {
            total_withdrawal: { increment: request.amount },
          },
        });

        const updatedTransactions = await tx.transaction.updateMany({
          where: {
            reference_id: request.id,
            type: TransactionType.WALLET_WITHDRAW,
            status: TransactionStatus.PENDING,
          },
          data: {
            status: TransactionStatus.COMPLETED,
            description: `Wallet withdrawal completed (transfer: ${transfer?.data?.id ?? 'n/a'})`,
          },
        });

        if (!updatedTransactions.count) {
          throw new NotFoundException(
            'Linked pending withdrawal transaction not found',
          );
        }

        return tx.withdrawalRequest.update({
          where: { id: request.id },
          data: {
            status: WithdrawalStatus.COMPLETED,
            processed_at: new Date(),
          },
        });
      });

      return {
        success: true,
        message: 'Withdrawal request processed successfully',
        data: completed,
        transfer: transfer?.data,
      };
    } catch (error) {
      this.logger.error('Error processing withdrawal request:', error);
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message: `Failed to process withdrawal request: ${errorMessage}`,
      };
    }
  }

  /**
   * List withdrawal requests for the current user (application side).
   */
  async getMyWithdrawalRequests(
    userId: string,
    queryDto: WalletWithdrawalQueryDto,
  ) {
    this.validateUserId(userId);

    const page = queryDto.page ?? 1;
    const limit = queryDto.limit ?? 10;

    const where: Prisma.WithdrawalRequestWhereInput = {
      user_id: userId,
      ...(queryDto.status ? { status: queryDto.status } : {}),
    };

    const [requests, total] = await this.prisma.$transaction([
      this.prisma.withdrawalRequest.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { requested_at: 'desc' },
      }),
      this.prisma.withdrawalRequest.count({ where }),
    ]);

    return {
      success: true,
      data: requests,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Mark an old transaction-based withdrawal as completed.
   * Kept for backward compatibility with existing internal usage.
   */
  async completeWithdrawal(transactionId: string) {
    if (!transactionId) {
      throw new BadRequestException('transactionId is required');
    }

    return this.prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.findUnique({
        where: { id: transactionId },
      });

      if (!transaction) {
        throw new NotFoundException('Withdrawal transaction not found');
      }

      if (transaction.type !== TransactionType.WALLET_WITHDRAW) {
        throw new BadRequestException(
          'Invalid transaction type for withdrawal',
        );
      }

      if (transaction.status !== TransactionStatus.PENDING) {
        throw new BadRequestException('Withdrawal is already processed');
      }

      const wallet = await this.ensureWalletInTx(tx, transaction.user_id);

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          total_withdrawal: {
            increment: transaction.amount,
          },
        },
      });

      return tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: TransactionStatus.COMPLETED,
        },
      });
    });
  }

  /**
   * Mark an old transaction-based withdrawal as failed and refund balance.
   * Kept for backward compatibility with existing internal usage.
   */
  async failWithdrawal(transactionId: string) {
    if (!transactionId) {
      throw new BadRequestException('transactionId is required');
    }

    return this.prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.findUnique({
        where: { id: transactionId },
      });

      if (!transaction) {
        throw new NotFoundException('Withdrawal transaction not found');
      }

      if (transaction.type !== TransactionType.WALLET_WITHDRAW) {
        throw new BadRequestException(
          'Invalid transaction type for withdrawal',
        );
      }

      if (transaction.status !== TransactionStatus.PENDING) {
        throw new BadRequestException('Withdrawal is already processed');
      }

      const wallet = await this.ensureWalletInTx(tx, transaction.user_id);

      const failedWithdrawal = await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: TransactionStatus.FAILED,
        },
      });

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          available_for_withdraw: {
            increment: transaction.amount,
          },
        },
      });

      const refundTransaction = await tx.transaction.create({
        data: {
          user_id: transaction.user_id,
          wallet_id: wallet.id,
          type: TransactionType.WALLET_REFUND,
          direction: TransactionDirection.CREDIT,
          amount: transaction.amount,
          status: TransactionStatus.REFUNDED,
          reference_id: transaction.id,
          description: `Refund for failed withdrawal ${transaction.id}`,
        },
      });

      return {
        failedWithdrawal,
        refundTransaction,
      };
    });
  }

  /**
   * List wallet transactions for current user with pagination/filters.
   */
  async getWalletTransactions(userId: string, queryDto: WalletQueryDto) {
    this.validateUserId(userId);

    const page = queryDto.page ?? 1;
    const limit = queryDto.limit ?? 10;

    const where: Prisma.TransactionWhereInput = {
      user_id: userId,
      ...(queryDto.type ? { type: queryDto.type } : {}),
      ...(queryDto.status ? { status: queryDto.status } : {}),
    };

    const [transactions, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: {
          created_at: 'desc',
        },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      success: true,
      data: transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Validate required user id input.
   */
  private validateUserId(userId: string) {
    if (!userId || typeof userId !== 'string') {
      throw new BadRequestException('userId is required');
    }
  }

  /**
   * Validate numeric amount is positive.
   */
  private validateAmount(amount: number) {
    if (typeof amount !== 'number' || Number.isNaN(amount) || amount <= 0) {
      throw new BadRequestException('Amount must be greater than zero');
    }
  }

  /**
   * Convert number/string input to Prisma Decimal and ensure positive value.
   */
  private toDecimal(amount: number | string | Prisma.Decimal) {
    const decimal = new Prisma.Decimal(amount);

    if (decimal.lte(0)) {
      throw new BadRequestException('Amount must be greater than zero');
    }

    return decimal;
  }

  /**
   * Return decimal zero helper.
   */
  private zeroDecimal() {
    return new Prisma.Decimal(0);
  }

  /**
   * Resolve withdrawal commission percentage from platform fee config.
   */
  private resolveCommissionPercentage(
    userType?: string | null,
    platformFee?: {
      artist_platform_fee?: Prisma.Decimal | number | null;
      musician_platform_fee?: Prisma.Decimal | number | null;
      platform_fee?: Prisma.Decimal | number | null;
    } | null,
  ) {
    if (!platformFee) {
      return 0;
    }

    if (userType === 'artist') {
      return Number(platformFee.artist_platform_fee ?? 0);
    }

    if (userType === 'musician') {
      return Number(platformFee.musician_platform_fee ?? 0);
    }

    return Number(platformFee.platform_fee ?? 0);
  }

  /**
   * Queue worker helper:
   * - If a request is already PROCESSING, leave queue untouched.
   * - Otherwise start the oldest PENDING request.
   */
  async tryStartNextWithdrawalProcessing() {
    return this.prisma.$transaction(async (tx) => {
      const activeProcessing = await tx.withdrawalRequest.findFirst({
        where: { status: WithdrawalStatus.PROCESSING },
        orderBy: { requested_at: 'asc' },
      });

      if (activeProcessing) {
        return {
          started: false,
          queued: true,
          processing_request_id: activeProcessing.id,
          message: 'Another withdrawal is currently processing',
        };
      }

      const oldestPending = await tx.withdrawalRequest.findFirst({
        where: { status: WithdrawalStatus.PENDING },
        orderBy: { requested_at: 'asc' },
      });

      if (!oldestPending) {
        return {
          started: false,
          queued: false,
          message: 'No pending withdrawal request found',
        };
      }

      // updateMany with status condition gives safe optimistic locking.
      const updated = await tx.withdrawalRequest.updateMany({
        where: {
          id: oldestPending.id,
          status: WithdrawalStatus.PENDING,
        },
        data: {
          status: WithdrawalStatus.PROCESSING,
        },
      });

      if (!updated.count) {
        return {
          started: false,
          queued: true,
          message: 'Withdrawal was picked by another worker',
        };
      }

      const processingRequest = await tx.withdrawalRequest.findUnique({
        where: { id: oldestPending.id },
      });

      return {
        started: true,
        queued: false,
        message: 'Withdrawal moved to processing',
        data: processingRequest,
      };
    });
  }

  /**
   * Ensure wallet exists in transaction context and normalize nullable money fields.
   */
  private async ensureWalletInTx(tx: Prisma.TransactionClient, userId: string) {
    this.validateUserId(userId);

    const wallet = await tx.wallet.upsert({
      where: { user_id: userId },
      create: {
        user_id: userId,
        currency: 'usd',
        available_for_withdraw: this.zeroDecimal(),
        pending_clearance: this.zeroDecimal(),
        total_earnings: this.zeroDecimal(),
        total_withdrawal: this.zeroDecimal(),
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
          wallet.available_for_withdraw ?? this.zeroDecimal(),
        pending_clearance: wallet.pending_clearance ?? this.zeroDecimal(),
        total_earnings: wallet.total_earnings ?? this.zeroDecimal(),
        total_withdrawal: wallet.total_withdrawal ?? this.zeroDecimal(),
      },
    });
  }
}
