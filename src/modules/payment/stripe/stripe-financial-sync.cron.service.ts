import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "src/prisma/prisma.service";
import { StripeService } from "./stripe.service";
import { Cron, CronExpression } from "@nestjs/schedule";

@Injectable()
export class StripeFinancialSyncCronService {
  private readonly logger = new Logger(StripeFinancialSyncCronService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeService: StripeService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async syncStripeFinancials() {
    const orders = await this.prisma.order.findMany({
      where: {
        payment_gateway: 'stripe',
        payment_status: 'completed',
        payment_intent_id: { not: null },
        OR: [{ stripe_fee: 0 }, { net_amount: 0 }],
      },
      select: {
        id: true,
        payment_intent_id: true,
      },
      take: 100,
      orderBy: { created_at: 'asc' },
    });

    for (const order of orders) {
      try {
        const financials =
          await this.stripeService.getPaymentIntentFinancials(
            order.payment_intent_id,
          );

        if (!financials) {
          continue;
        }

        await this.prisma.order.update({
          where: { id: order.id },
          data: {
            stripe_fee: financials.stripeFee,
            net_amount: financials.netAmount,
          },
        });
      } catch (error) {
        this.logger.error(`Order sync failed: ${order.id}`, error);
      }
    }

    const tips = await this.prisma.tip.findMany({
      where: {
        status: 'PAID',
        transaction_id: { not: null },
        OR: [{ stripe_fee: 0 }, { net_amount: 0 }],
      },
      select: {
        id: true,
        transaction_id: true,
      },
      take: 100,
      orderBy: { created_at: 'asc' },
    });

    for (const tip of tips) {
      try {
        const financials =
          await this.stripeService.getPaymentIntentFinancials(
            tip.transaction_id,
          );

        if (!financials) {
          continue;
        }

        await this.prisma.tip.update({
          where: { id: tip.id },
          data: {
            stripe_fee: financials.stripeFee,
            net_amount: financials.netAmount,
          },
        });
      } catch (error) {
        this.logger.error(`Tip sync failed: ${tip.id}`, error);
      }
    }
  }
}