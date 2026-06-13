import { Injectable, Logger } from '@nestjs/common';
import {
  ClearanceStatus,
  OrderStatus,
  Prisma,
  TransactionDirection,
  TransactionStatus,
  TransactionType,
} from '@prisma/client';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class OrderClearanceCronService {
  private readonly logger = new Logger(OrderClearanceCronService.name);

  constructor(private readonly prisma: PrismaService) {}

  // Every 10 minutes
  @Cron(CronExpression.EVERY_10_MINUTES)
  async releaseCompletedTipClearance() {
    const platformFee = await this.prisma.platformFee.findFirst({
      select: { clearance_time: true },
    });

    const clearanceDays = Number(platformFee?.clearance_time ?? 0);
    const now = new Date();
    const cutoff = new Date(
      now.getTime() - clearanceDays * 24 * 60 * 60 * 1000,
    );

    const tips = await this.prisma.tip.findMany({
      where: {
        status: 'PAID',
        clearance_status: ClearanceStatus.pending,
        created_at: {
          lte: cutoff,
        },
      },
      select: {
        id: true,
        receiver_id: true,
        amount: true,
        created_at: true,
      },
      orderBy: {
        created_at: 'asc',
      },
      take: 200,
    });

    if (!tips.length) {
      return;
    }

    let movedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const tip of tips) {
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const claim = await tx.tip.updateMany({
            where: {
              id: tip.id,
              clearance_status: ClearanceStatus.pending,
            },
            data: {
              clearance_status: ClearanceStatus.processing,
            },
          });

          if (!claim.count) {
            return 'skipped' as const;
          }

          const amount = new Prisma.Decimal(tip.amount);
          const wallet = await this.ensureWalletInTx(tx, tip.receiver_id);

          const latestWallet = await tx.wallet.findUnique({
            where: { id: wallet.id },
          });
          const pendingBalance =
            latestWallet?.pending_clearance ?? new Prisma.Decimal(0);

          if (pendingBalance.lt(amount)) {
            await tx.tip.update({
              where: { id: tip.id },
              data: {
                clearance_status: ClearanceStatus.pending,
              },
            });
            return 'skipped' as const;
          }

          // Release funds from pending to available
          await tx.wallet.update({
            where: { id: wallet.id },
            data: {
              pending_clearance: { decrement: amount },
              available_for_withdraw: { increment: amount },
              total_earnings: { increment: amount },
            },
          });

          await tx.transaction.create({
            data: {
              user_id: tip.receiver_id,
              wallet_id: wallet.id,
              type: TransactionType.COMMISSION, // or define TIP_RELEASE if you prefer
              direction: TransactionDirection.CREDIT,
              amount,
              status: TransactionStatus.COMPLETED,
              reference_id: tip.id,
              description: 'Tip funds released from pending clearance',
            },
          });

          await tx.tip.update({
            where: { id: tip.id },
            data: {
              clearance_status: ClearanceStatus.released,
            },
          });

          return 'moved' as const;
        });

        if (result === 'moved') {
          movedCount += 1;
        } else {
          skippedCount += 1;
        }
      } catch (error: any) {
        failedCount += 1;
        this.logger.error(
          `Failed clearance release for tip ${tip.id}: ${error?.message ?? error}`,
        );
      }
    }

    this.logger.log(
      `Tip Clearance cron done: moved=${movedCount}, skipped=${skippedCount}, failed=${failedCount}`,
    );
  }

  // Every 10 minutes
  @Cron(CronExpression.EVERY_10_MINUTES)
  async releaseCancelledSplitOrderClearance() {
    const platformFee = await this.prisma.platformFee.findFirst({
      select: { clearance_time: true },
    });

    const clearanceDays = Number(platformFee?.clearance_time ?? 0);
    const now = new Date();
    const cutoff = new Date(
      now.getTime() - clearanceDays * 24 * 60 * 60 * 1000,
    );

    const orders = await this.prisma.order.findMany({
      where: {
        status: OrderStatus.cancelled,
        clearance_status: ClearanceStatus.pending,
        order_completed_date: {
          not: null,
          lte: cutoff,
        },
      },
      select: {
        id: true,
        service_owner_id: true,
      },
      orderBy: {
        order_completed_date: 'asc',
      },
      take: 200,
    });

    if (!orders.length) {
      return;
    }

    let movedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const order of orders) {
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const claim = await tx.order.updateMany({
            where: {
              id: order.id,
              clearance_status: ClearanceStatus.pending,
            },
            data: {
              clearance_status: ClearanceStatus.processing,
            },
          });

          if (!claim.count) {
            return 'skipped' as const;
          }

          const existingRelease = await tx.transaction.findFirst({
            where: {
              reference_id: order.id,
              description: 'Funds released from pending clearance',
            },
          });

          if (existingRelease) {
            await tx.order.update({
              where: { id: order.id },
              data: {
                clearance_status: ClearanceStatus.released,
              },
            });
            return 'already_released' as const;
          }

          const pendingCapture = await tx.transaction.findFirst({
            where: {
              reference_id: order.id,
              type: TransactionType.ORDER_PAYMENT,
              status: TransactionStatus.COMPLETED,
              user_id: order.service_owner_id,
            },
          });

          if (!pendingCapture || !pendingCapture.amount) {
            await tx.order.update({
              where: { id: order.id },
              data: { clearance_status: ClearanceStatus.released },
            });
            return 'skipped' as const; // Nothing to clear
          }

          const amount = new Prisma.Decimal(pendingCapture.amount as any);
          const wallet = await this.ensureWalletInTx(
            tx,
            order.service_owner_id,
          );

          const latestWallet = await tx.wallet.findUnique({
            where: { id: wallet.id },
          });
          const pendingBalance =
            latestWallet?.pending_clearance ?? new Prisma.Decimal(0);

          if (pendingBalance.lt(amount)) {
            await tx.order.update({
              where: { id: order.id },
              data: { clearance_status: ClearanceStatus.pending },
            });
            return 'skipped' as const;
          }

          await tx.wallet.update({
            where: { id: wallet.id },
            data: {
              pending_clearance: { decrement: amount },
              available_for_withdraw: { increment: amount },
              total_earnings: { increment: amount },
            },
          });

          await tx.transaction.create({
            data: {
              user_id: order.service_owner_id,
              wallet_id: wallet.id,
              order_id: order.id,
              type: TransactionType.COMMISSION,
              direction: TransactionDirection.CREDIT,
              amount,
              status: TransactionStatus.COMPLETED,
              reference_id: order.id,
              description: 'Funds released from pending clearance',
            },
          });

          await tx.order.update({
            where: { id: order.id },
            data: { clearance_status: ClearanceStatus.released },
          });

          return 'moved' as const;
        });

        if (result === 'moved') {
          movedCount += 1;
        } else {
          skippedCount += 1;
        }
      } catch (error: any) {
        failedCount += 1;
        this.logger.error(
          `Failed clearance release for cancelled order ${order.id}: ${error?.message ?? error}`,
        );
      }
    }

    this.logger.log(
      `Cancelled Split Clearance cron done: moved=${movedCount}, skipped=${skippedCount}, failed=${failedCount}`,
    );
  }

  // Every 10 minutes
  @Cron(CronExpression.EVERY_10_MINUTES)
  async releaseCompletedOrderClearance() {
    const platformFee = await this.prisma.platformFee.findFirst({
      select: { clearance_time: true },
    });

    const clearanceDays = Number(platformFee?.clearance_time ?? 0);
    const now = new Date();
    const cutoff = new Date(
      now.getTime() - clearanceDays * 24 * 60 * 60 * 1000,
    );

    const orders = await this.prisma.order.findMany({
      where: {
        status: OrderStatus.completed,
        clearance_status: ClearanceStatus.pending,
        payment_status: 'completed',
        order_completed_date: {
          not: null,
          lte: cutoff,
        },
      },
      select: {
        id: true,
        service_owner_id: true,
        price: true,
        order_completed_date: true,
      },
      orderBy: {
        order_completed_date: 'asc',
      },
      take: 200,
    });

    if (!orders.length) {
      return;
    }

    let movedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const order of orders) {
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const claim = await tx.order.updateMany({
            where: {
              id: order.id,
              clearance_status: ClearanceStatus.pending,
            },
            data: {
              clearance_status: ClearanceStatus.processing,
            },
          });

          if (!claim.count) {
            return 'skipped' as const;
          }

          const existingRelease = await tx.transaction.findFirst({
            where: {
              reference_id: order.id,
              description: 'Funds released from pending clearance',
            },
          });

          if (existingRelease) {
            await tx.order.update({
              where: { id: order.id },
              data: {
                clearance_status: ClearanceStatus.released,
              },
            });
            return 'already_released' as const;
          }

          const pendingCapture = await tx.transaction.findFirst({
            where: {
              reference_id: order.id,
              type: TransactionType.ORDER_PAYMENT,
              status: TransactionStatus.COMPLETED,
              user_id: order.service_owner_id,
            },
          });

          const amount = pendingCapture?.amount
            ? new Prisma.Decimal(pendingCapture.amount as any)
            : new Prisma.Decimal(order.price);

          const wallet = await this.ensureWalletInTx(
            tx,
            order.service_owner_id,
          );

          if (!pendingCapture) {
            await tx.wallet.update({
              where: { id: wallet.id },
              data: {
                pending_clearance: { increment: amount },
                total_earnings: { increment: amount },
              },
            });

            await tx.transaction.create({
              data: {
                user_id: order.service_owner_id,
                wallet_id: wallet.id,
                order_id: order.id,
                type: TransactionType.ORDER_PAYMENT,
                direction: TransactionDirection.CREDIT,
                amount,
                status: TransactionStatus.COMPLETED,
                reference_id: order.id,
                description: 'Order earnings added to pending clearance',
              },
            });
          }

          const latestWallet = await tx.wallet.findUnique({
            where: { id: wallet.id },
          });
          const pendingBalance =
            latestWallet?.pending_clearance ?? new Prisma.Decimal(0);

          if (pendingBalance.lt(amount)) {
            await tx.order.update({
              where: { id: order.id },
              data: {
                clearance_status: ClearanceStatus.pending,
              },
            });
            return 'skipped' as const;
          }

          await tx.wallet.update({
            where: { id: wallet.id },
            data: {
              pending_clearance: { decrement: amount },
              available_for_withdraw: { increment: amount },
            },
          });

          await tx.transaction.create({
            data: {
              user_id: order.service_owner_id,
              wallet_id: wallet.id,
              order_id: order.id,
              type: TransactionType.COMMISSION,
              direction: TransactionDirection.CREDIT,
              amount,
              status: TransactionStatus.COMPLETED,
              reference_id: order.id,
              description: 'Funds released from pending clearance',
            },
          });

          await tx.order.update({
            where: { id: order.id },
            data: {
              clearance_status: ClearanceStatus.released,
            },
          });

          return 'moved' as const;
        });

        if (result === 'moved') {
          movedCount += 1;
        } else {
          skippedCount += 1;
        }
      } catch (error: any) {
        failedCount += 1;
        this.logger.error(
          `Failed clearance release for order ${order.id}: ${error?.message ?? error}`,
        );
      }
    }

    this.logger.log(
      `Clearance cron done: moved=${movedCount}, skipped=${skippedCount}, failed=${failedCount}`,
    );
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
}
