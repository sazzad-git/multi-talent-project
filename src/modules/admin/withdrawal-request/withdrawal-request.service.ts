import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  TransactionDirection,
  TransactionStatus,
  TransactionType,
  WithdrawalStatus,
} from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { WithdrawalRequestQueryDto } from './dto/withdrawal-request-query.dto';
import { UpdateWithdrawalStatusDto } from './dto/update-withdrawal-status.dto';

/**
 * Admin service for withdrawal requests:
 * - list and inspect requests
 * - transition statuses safely
 * - process queue one by one
 */
@Injectable()
export class WithdrawalRequestService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List withdrawal requests with optional filters.
   */
  async findAll(query: WithdrawalRequestQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.WithdrawalRequestWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.user_id ? { user_id: query.user_id } : {}),
      ...(query.search
        ? {
            user: {
              OR: [
                { username: { contains: query.search, mode: 'insensitive' } },
                { email: { contains: query.search, mode: 'insensitive' } },
                { name: { contains: query.search, mode: 'insensitive' } },
              ],
            },
          }
        : {}),
    };

    const [requests, total] = await this.prisma.$transaction([
      this.prisma.withdrawalRequest.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { requested_at: 'asc' },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              name: true,
              type: true,
            },
          },
        },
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
   * Fetch one withdrawal request by id.
   */
  async findOne(id: string) {
    const request = await this.prisma.withdrawalRequest.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            name: true,
            type: true,
          },
        },
      },
    });

    if (!request) {
      throw new NotFoundException('Withdrawal request not found');
    }

    return {
      success: true,
      data: request,
    };
  }

  /**
   * Update request status with queue-safe transitions.
   */
  async updateStatus(id: string, dto: UpdateWithdrawalStatusDto) {
    let shouldStartNext = false;

    const result = await this.prisma.$transaction(async (tx) => {
      const request = await tx.withdrawalRequest.findUnique({
        where: { id },
      });

      if (!request) {
        throw new NotFoundException('Withdrawal request not found');
      }

      if (request.status === dto.status) {
        return {
          success: true,
          message: 'Withdrawal request is already in the requested status',
          data: request,
        };
      }

      if (dto.status === WithdrawalStatus.PENDING) {
        throw new BadRequestException('Cannot move request back to PENDING');
      }

      if (dto.status === WithdrawalStatus.PROCESSING) {
        const statusResult = await this.markAsProcessingOrQueue(tx, request.id);
        return statusResult;
      }

      if (dto.status === WithdrawalStatus.COMPLETED) {
        const updated = await this.completeWithdrawalInTx(tx, request.id);
        shouldStartNext = true;
        return {
          success: true,
          message: 'Withdrawal request completed successfully',
          data: updated,
        };
      }

      if (
        dto.status === WithdrawalStatus.FAILED ||
        dto.status === WithdrawalStatus.REJECTED
      ) {
        const updated = await this.rejectOrFailWithdrawalInTx(
          tx,
          request.id,
          dto.status,
        );
        shouldStartNext = true;
        return {
          success: true,
          message: `Withdrawal request marked as ${dto.status.toLowerCase()}`,
          data: updated,
        };
      }

      throw new BadRequestException('Unsupported withdrawal status transition');
    });

    if (!shouldStartNext) {
      return result;
    }

    // After a terminal status, try starting the next pending request.
    const queue = await this.processNextPending();

    return {
      ...result,
      queue,
    };
  }

  /**
   * Try to move one pending request to PROCESSING.
   */
  async processNextPending() {
    return this.prisma.$transaction(async (tx) => {
      const activeProcessing = await tx.withdrawalRequest.findFirst({
        where: { status: WithdrawalStatus.PROCESSING },
      });

      if (activeProcessing) {
        return {
          started: false,
          queued: true,
          processing_request_id: activeProcessing.id,
          message: 'A withdrawal is already in processing',
        };
      }

      const nextPending = await tx.withdrawalRequest.findFirst({
        where: { status: WithdrawalStatus.PENDING },
        orderBy: { requested_at: 'asc' },
      });

      if (!nextPending) {
        return {
          started: false,
          queued: false,
          message: 'No pending withdrawal requests',
        };
      }

      const updatedCount = await tx.withdrawalRequest.updateMany({
        where: {
          id: nextPending.id,
          status: WithdrawalStatus.PENDING,
        },
        data: {
          status: WithdrawalStatus.PROCESSING,
        },
      });

      if (!updatedCount.count) {
        return {
          started: false,
          queued: true,
          message: 'Pending request was picked by another worker',
        };
      }

      const startedRequest = await tx.withdrawalRequest.findUnique({
        where: { id: nextPending.id },
      });

      return {
        started: true,
        queued: false,
        message: 'Next pending request moved to processing',
        data: startedRequest,
      };
    });
  }

  /**
   * Move request to PROCESSING if queue is free; otherwise keep as PENDING.
   */
  private async markAsProcessingOrQueue(
    tx: Prisma.TransactionClient,
    requestId: string,
  ) {
    const request = await tx.withdrawalRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Withdrawal request not found');
    }

    if (request.status !== WithdrawalStatus.PENDING) {
      throw new BadRequestException(
        'Only pending withdrawals can be moved to processing',
      );
    }

    const activeProcessing = await tx.withdrawalRequest.findFirst({
      where: {
        status: WithdrawalStatus.PROCESSING,
        id: { not: requestId },
      },
    });

    if (activeProcessing) {
      return {
        success: true,
        message:
          'Another withdrawal is processing. This request remains queued (PENDING).',
        data: request,
      };
    }

    const updated = await tx.withdrawalRequest.update({
      where: { id: requestId },
      data: { status: WithdrawalStatus.PROCESSING },
    });

    return {
      success: true,
      message: 'Withdrawal request moved to processing',
      data: updated,
    };
  }

  /**
   * Complete a processing withdrawal:
   * - request -> COMPLETED
   * - wallet.total_withdrawal increment
   * - linked WALLET_WITHDRAW transaction -> COMPLETED
   */
  private async completeWithdrawalInTx(
    tx: Prisma.TransactionClient,
    requestId: string,
  ) {
    const request = await tx.withdrawalRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Withdrawal request not found');
    }

    if (request.status !== WithdrawalStatus.PROCESSING) {
      throw new BadRequestException(
        'Only processing withdrawals can be completed',
      );
    }

    const wallet = await this.ensureWalletInTx(tx, request.user_id);

    await tx.wallet.update({
      where: { id: wallet.id },
      data: {
        total_withdrawal: { increment: request.amount },
      },
    });

    await tx.transaction.updateMany({
      where: {
        reference_id: request.id,
        type: TransactionType.WALLET_WITHDRAW,
        status: TransactionStatus.PENDING,
      },
      data: {
        status: TransactionStatus.COMPLETED,
        description: 'Wallet withdrawal completed',
      },
    });

    return tx.withdrawalRequest.update({
      where: { id: request.id },
      data: {
        status: WithdrawalStatus.COMPLETED,
        processed_at: new Date(),
      },
    });
  }

  /**
   * Reject/fail a withdrawal:
   * - request -> REJECTED/FAILED
   * - refund amount back to wallet available balance
   * - linked WALLET_WITHDRAW transaction -> FAILED
   * - create WALLET_REFUND transaction
   */
  private async rejectOrFailWithdrawalInTx(
    tx: Prisma.TransactionClient,
    requestId: string,
    status: 'REJECTED' | 'FAILED',
  ) {
    const request = await tx.withdrawalRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Withdrawal request not found');
    }

    if (
      request.status !== WithdrawalStatus.PENDING &&
      request.status !== WithdrawalStatus.PROCESSING
    ) {
      throw new BadRequestException(
        'Only pending/processing withdrawals can be failed or rejected',
      );
    }

    const wallet = await this.ensureWalletInTx(tx, request.user_id);

    await tx.wallet.update({
      where: { id: wallet.id },
      data: {
        available_for_withdraw: { increment: request.amount },
      },
    });

    await tx.transaction.updateMany({
      where: {
        reference_id: request.id,
        type: TransactionType.WALLET_WITHDRAW,
        status: TransactionStatus.PENDING,
      },
      data: {
        status: TransactionStatus.FAILED,
        description: `Wallet withdrawal ${status.toLowerCase()}`,
      },
    });

    await tx.transaction.create({
      data: {
        user_id: request.user_id,
        wallet_id: wallet.id,
        type: TransactionType.WALLET_REFUND,
        direction: TransactionDirection.CREDIT,
        amount: request.amount,
        status: TransactionStatus.REFUNDED,
        reference_id: request.id,
        description: `Refund for ${status.toLowerCase()} withdrawal ${request.id}`,
      },
    });

    return tx.withdrawalRequest.update({
      where: { id: request.id },
      data: {
        status,
        processed_at: new Date(),
      },
    });
  }

  /**
   * Ensure wallet exists for transaction operations.
   */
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
}
