import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StripePayment } from '../../../common/lib/Payment/stripe/StripePayment';
import { PrismaService } from 'src/prisma/prisma.service';
import Stripe from 'stripe';
import appConfig from 'src/config/app.config';
import { TransactionRepository } from 'src/common/repository/transaction/transaction.repository';
import { NotificationAudience, NotificationService } from 'src/modules/application/notification/notification.service';
import { NotificationReferenceType, NotificationType } from '@prisma/client';
import { DateHelper } from 'src/common/helper/date.helper';
import { ConversationService } from 'src/modules/chat/conversation/conversation.service';

@Injectable()
export class StripeService {
  private stripe: Stripe;

  constructor(private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
        private conversationService: ConversationService,
  ) {
    this.stripe = new Stripe(appConfig().payment.stripe.secret_key, {
      apiVersion: '2025-03-31.basil',
    });
  }

  async handleWebhook(rawBody: string, sig: string | string[]) {
    return StripePayment.handleWebhook(rawBody, sig);
  }


  async createCustomer(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    if (user.billing_id) {
      try {
        const existingCustomer = await this.stripe.customers.retrieve(
          user.billing_id,
        );
        if (!('deleted' in existingCustomer)) {
          return existingCustomer.id;
        }
      } catch (error) {
        // Customer not found or other errors, proceed to create a new one
      }
    }

    const customer = await StripePayment.createCustomer({
      user_id: user.id,
      email: user.email,
      name: user.name,
    });

    if (customer) {
      await this.prisma.user.update({
        where: {
          id: user.id,
        },
        data: {
          billing_id: customer.id,
        },
      });
    }
    return customer.id;
  }

  // ensure user connected account
  private async ensureConnectAccount(userId: string): Promise<string> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // If we already have an account id, validate it; if it is wrong (e.g., a customer id), recreate.
    if (user.stripe_account_id && user.stripe_account_id.startsWith('acct_')) {
      try {
        const acct = await this.stripe.accounts.retrieve(
          user.stripe_account_id,
        );
        if (!('deleted' in acct)) {
          return acct.id;
        }
      } catch (err: any) {
        if (err?.statusCode !== 404) {
          throw err;
        }
      }
    }

    if (!user?.email) {
      throw new BadRequestException('User email is required for onboarding');
    }

    const account = await this.stripe.accounts.create({
      type: 'express',
      email: user.email,
      capabilities: {
        transfers: { requested: true },
      },
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { stripe_account_id: account.id },
    });

    return account.id;
  }

  // create stripe onboarding link
  async createOnboardingLink(userId: string) {
    const accountId = await this.ensureConnectAccount(userId);
    const refresh_url = appConfig().app.onboarding_refresh_url;
    const return_url = appConfig().app.onboarding_return_url;

    const link = await this.stripe.accountLinks.create({
      account: accountId,
      refresh_url: refresh_url,
      return_url: return_url,
      type: 'account_onboarding',
    });

    return {
      success: true,
      message: 'Onboarding link created successfully',
      link: link.url,
    };
  }

  async isOnBoardingCompleted(stripe_account_id: string) {
    try {
      const account = await this.stripe.accounts.retrieve(stripe_account_id);
      return (
        account.details_submitted &&
        account.charges_enabled &&
        account.payouts_enabled
      );
    } catch (error) {
      throw new InternalServerErrorException(
        'Unable to retrieve Stripe account information',
      );
    }
  }

  // get stripe dashboard login link
  async getStripeDashboardLoginLink(userId: string) {
    const accountId = await this.ensureConnectAccount(userId);
    const link = await this.stripe.accounts.createLoginLink(accountId);
    return {
      success: true,
      message: 'Stripe dashboard login link created successfully',
      link: link.url,
    };
  }

  async handleAccountUpdated(account: Stripe.Account) {
    const onboardingCompleted =
      account.details_submitted &&
      account.charges_enabled &&
      account.payouts_enabled;

    if (!onboardingCompleted) return;

    // Find user by stripe_account_id
    const user = await this.prisma.user.findFirst({
      where: {
        stripe_account_id: account.id,
        onboarding_completed: false,
      },
    });

    if (!user) return;

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        onboarding_completed: true,
      },
    });
  }

  async transfer({
    userId,
    amount,
    currency = 'usd',
    description,
    metadata,
  }: {
    userId: string;
    amount: number;
    currency?: string;
    description?: string;
    metadata?: Record<string, string>;
  }) {
    if (!userId) {
      throw new BadRequestException('userId is required');
    }

    if (typeof amount !== 'number' || Number.isNaN(amount) || amount <= 0) {
      throw new BadRequestException('amount must be greater than 0');
    }

    const normalizedCurrency = currency?.toLowerCase?.() || 'usd';
    const amountInCents = Math.round(amount * 100);

    if (!Number.isInteger(amountInCents) || amountInCents <= 0) {
      throw new BadRequestException('invalid transfer amount');
    }

    try {
      const accountId = await this.ensureConnectAccount(userId);
      const account = await this.stripe.accounts.retrieve(accountId);

      if ('deleted' in account) {
        throw new BadRequestException('Connected account is deleted');
      }

      if (!('deleted' in account)) {
        const transferCapability = account.capabilities?.transfers;
        if (transferCapability && transferCapability !== 'active') {
          throw new BadRequestException(
            'Connected account transfer capability is not active',
          );
        }
      }

      const transfer = await this.stripe.transfers.create({
        amount: amountInCents,
        currency: normalizedCurrency,
        destination: accountId,
        description,
        metadata,
      });

      return {
        success: true,
        message: 'Transfer created successfully',
        data: transfer,
      };
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      if (error?.type?.startsWith?.('Stripe')) {
        const stripeMessage =
          error?.raw?.message || error?.message || 'Stripe transfer failed';

        if (error?.code === 'balance_insufficient') {
          throw new BadRequestException('Insufficient Stripe balance');
        }

        if (
          error?.code === 'account_invalid' ||
          error?.code === 'resource_missing'
        ) {
          throw new BadRequestException('Invalid Stripe connected account');
        }

        if (
          error?.code === 'amount_too_small' ||
          error?.code === 'parameter_invalid_integer'
        ) {
          throw new BadRequestException('Transfer amount is invalid');
        }

        throw new BadRequestException(stripeMessage);
      }

      throw new InternalServerErrorException(
        'Unable to create Stripe transfer',
      );
    }
  }

  async getPlatformBankAccounts() {
    const account = await this.stripe.accounts.retrieve();
    const bankAccounts = await this.stripe.accounts.listExternalAccounts(
      account.id,
      {
        object: 'bank_account',
        limit: 100,
      },
    );

    return {
      success: true,
      data: bankAccounts.data,
    };
  }

  async getChargeDetails(chargeId: string) {
    // Retrieve full charge details
    const charge = await this.stripe.charges.retrieve(chargeId as string);

    // Retrieve balance transaction (this contains fees)
    const balanceTransaction = await this.stripe.balanceTransactions.retrieve(
      charge.balance_transaction as string,
    );

    return {
      amount: balanceTransaction.amount / 100,
      fee: balanceTransaction.fee / 100,
      net: balanceTransaction.net / 100,
      fee_details: balanceTransaction.fee_details,
      currency: balanceTransaction.fee_details[0]?.currency || 'usd',
    };
  }


  // handle tips
  async handleTip(paymentIntent: Stripe.PaymentIntent) {
    const tipId = paymentIntent.metadata.tip_id;
    const receiverId = paymentIntent.metadata.receiver_id;
    const amount = paymentIntent.amount / 100; // Amount in dollars

    // 1. Update Tip status
    await this.prisma.tip.update({
      where: { id: tipId },
      data: { status: 'PAID' },
    });

    // 2. Update Receiver Wallet
    const wallet = await this.prisma.wallet.findUnique({
      where: { user_id: receiverId },
    });

    if (wallet) {
      await this.prisma.wallet.update({
        where: { user_id: receiverId },
        data: {
          pending_clearance: { increment: amount },
        },
      });
    }

    // 3. Create Payment Transaction
    await TransactionRepository.createTransaction({
      order_id: null,
      amount: amount,
      currency: paymentIntent.currency,
      reference_number: paymentIntent.id,
      status: 'succeeded',
    });

    const buyerTitle = 'Tip Sent Successfully';
    const buyerText = `You sent a tip for order ${paymentIntent.metadata.order_number || paymentIntent.metadata.order_id}`;
    const sellerTitle = 'Tip Received';
    const sellerText = `You received a tip for order ${paymentIntent.metadata.order_number || paymentIntent.metadata.order_id}`;

    await this.notificationService.createAndSendNotification({
      receiverId: paymentIntent.metadata.order_user_id,
      audience: NotificationAudience.EARNING,
      notificationType: NotificationType.ORDER_TIP_PAID,
      referenceType: NotificationReferenceType.TIP,
      referenceId: paymentIntent.metadata.tip_id,
      title: buyerTitle,
      text: buyerText,
      senderId: paymentIntent.metadata.order_user_id,
      metadata: {
        order_id: paymentIntent.metadata.order_id,
        order_number: paymentIntent.metadata.order_number,
        tip_id: paymentIntent.metadata.tip_id,
        tip_amount: paymentIntent.metadata.tip_amount,
        payment_gateway: 'stripe',
        payment_intent_id: paymentIntent.id,
        receiver_role: 'buyer',
      },
      emailSubject: buyerTitle,
      emailTemplate: 'notification-email',
    });

    await this.notificationService.createAndSendNotification({
      receiverId: paymentIntent.metadata.service_owner_id,
      audience: NotificationAudience.EARNING,
      notificationType: NotificationType.ORDER_TIP_PAID,
      referenceType: NotificationReferenceType.TIP,
      referenceId: paymentIntent.metadata.tip_id,
      title: sellerTitle,
      text: sellerText,
      senderId: paymentIntent.metadata.order_user_id,
      metadata: {
        order_id: paymentIntent.metadata.order_id,
        order_number: paymentIntent.metadata.order_number,
        tip_id: paymentIntent.metadata.tip_id,
        tip_amount: paymentIntent.metadata.tip_amount,
        payment_gateway: 'stripe',
        payment_intent_id: paymentIntent.id,
        receiver_role: 'seller',
      },
      emailSubject: sellerTitle,
      emailTemplate: 'notification-email',
    });
  }

  // handle extra service payment
  async handleExtraServicePayment(paymentIntent: Stripe.PaymentIntent) {
    const amount = paymentIntent.amount / 100;
    const offerId = paymentIntent.metadata.offer_id;

    if (offerId) {
      const offer = await this.prisma.extraServiceOffer.findUnique({
        where: { id: offerId },
      });

      if (offer) {
        // Increment order total upon successfully paid extra service
        await this.prisma.order.update({
          where: { id: paymentIntent.metadata.order_id },
          data: {
            total: { increment: offer.price },
          },
        });
      }
    }

    await TransactionRepository.createTransaction({
      order_id: paymentIntent.metadata.order_id,
      amount: amount,
      currency: paymentIntent.currency,
      reference_number: paymentIntent.id,
      status: 'succeeded',
      type: 'order',
    });

    const buyerTitle = 'Extra Service Purchased';
    const buyerText = `You paid for extra service "${paymentIntent.metadata.offer_title}"`;
    const sellerTitle = 'Extra Service Paid';
    const sellerText = `Buyer paid for extra service "${paymentIntent.metadata.offer_title}"`;

    await this.notificationService.createAndSendNotification({
      receiverId: paymentIntent.metadata.order_user_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_EXTRA_SERVICE_PAID,
      referenceType: NotificationReferenceType.OFFER,
      referenceId: paymentIntent.metadata.offer_id,
      title: buyerTitle,
      text: buyerText,
      senderId: paymentIntent.metadata.order_user_id,
      metadata: {
        order_id: paymentIntent.metadata.order_id,
        order_number: paymentIntent.metadata.order_number,
        offer_id: paymentIntent.metadata.offer_id,
        offer_title: paymentIntent.metadata.offer_title,
        offer_price: paymentIntent.metadata.offer_price,
        payment_gateway: 'stripe',
        payment_intent_id: paymentIntent.id,
        receiver_role: 'buyer',
      },
      emailSubject: buyerTitle,
      emailTemplate: 'notification-email',
    });

    await this.notificationService.createAndSendNotification({
      receiverId: paymentIntent.metadata.service_owner_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_EXTRA_SERVICE_PAID,
      referenceType: NotificationReferenceType.OFFER,
      referenceId: paymentIntent.metadata.offer_id,
      title: sellerTitle,
      text: sellerText,
      senderId: paymentIntent.metadata.order_user_id,
      metadata: {
        order_id: paymentIntent.metadata.order_id,
        order_number: paymentIntent.metadata.order_number,
        offer_id: paymentIntent.metadata.offer_id,
        offer_title: paymentIntent.metadata.offer_title,
        offer_price: paymentIntent.metadata.offer_price,
        payment_gateway: 'stripe',
        payment_intent_id: paymentIntent.id,
        receiver_role: 'seller',
      },
      emailSubject: sellerTitle,
      emailTemplate: 'notification-email',
    });
  }
  
  // handle order payment
  async handleOrderPayment(paymentIntent: Stripe.PaymentIntent) {
    await this.prisma.order.update({
      where: { id: paymentIntent.metadata.order_id },
      data: {
        payment_gateway: 'stripe',
        payment_date: new Date(),
        payment_status: 'completed',
        // net_amount: new Prisma.Decimal(chargeDetails.net).toFixed(2),
        // stripe_fee: new Prisma.Decimal(chargeDetails.fee).toFixed(2),
        calculated_delivery_date: DateHelper.calculateDateFromString(
          paymentIntent.metadata?.delivery_time,
        ),
      },
    });

    await this.conversationService.create({
      creator_id: paymentIntent?.metadata?.order_user_id,
      participant_id: paymentIntent?.metadata?.service_owner_id,
      order_id: paymentIntent?.metadata?.order_id,
      service_id: paymentIntent?.metadata?.service_id,
    });

    await TransactionRepository.createTransaction({
      order_id: paymentIntent?.metadata?.order_id,
      // amount: chargeDetails.amount,
      amount: paymentIntent.amount / 100,
      currency: paymentIntent.currency,
      reference_number: paymentIntent.id,
      status: 'succeeded',
      type: 'order',
    });


    const buyerTitle = 'Order Placed Successfully';
    const buyerText = `Your order ${paymentIntent.metadata.order_number || paymentIntent.metadata.order_id} has been placed successfully`;
    const sellerTitle = 'New Order Placed';
    const sellerText = `A new order ${paymentIntent.metadata.order_number || paymentIntent.metadata.order_id} has been placed`;

    await this.notificationService.createAndSendNotification({
      receiverId: paymentIntent.metadata.order_user_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_PLACED,
      referenceType: NotificationReferenceType.ORDER,
      referenceId: paymentIntent.metadata.order_id,
      title: buyerTitle,
      text: buyerText,
      senderId: paymentIntent.metadata.order_user_id,
      metadata: {
        order_id: paymentIntent.metadata.order_id,
        order_number: paymentIntent.metadata.order_number,
        payment_gateway: 'stripe',
        total: paymentIntent.metadata.total,
        receiver_role: 'buyer',
        payment_intent_id: paymentIntent.id,
      },
      emailSubject: buyerTitle,
      emailTemplate: 'notification-email',
    });

    await this.notificationService.createAndSendNotification({
      receiverId: paymentIntent.metadata.service_owner_id,
      audience: NotificationAudience.ORDER,
      notificationType: NotificationType.ORDER_PLACED,
      referenceType: NotificationReferenceType.ORDER,
      referenceId: paymentIntent.metadata.order_id,
      title: sellerTitle,
      text: sellerText,
      senderId: paymentIntent.metadata.order_user_id,
      metadata: {
        order_id: paymentIntent.metadata.order_id,
        order_number: paymentIntent.metadata.order_number,
        payment_gateway: 'stripe',
        total: paymentIntent.metadata.total,
        receiver_role: 'seller',
        payment_intent_id: paymentIntent.id,
      },
      emailSubject: sellerTitle,
      emailTemplate: 'notification-email',
    });
  }

  // add top-up for testing
  async addTopUp() {
    await this.stripe.topups.create({
      amount: 500000, // $5000
      currency: 'usd',
      description: 'Test top-up',
    });
  }
  
  // get payment intent financial details including fees and net amount
  async getPaymentIntentFinancials(paymentIntentId: string) {
  const paymentIntent = await this.stripe.paymentIntents.retrieve(
    paymentIntentId,
    {
      expand: ['latest_charge.balance_transaction'],
    },
  );

  if (!paymentIntent.latest_charge) {
    return null;
  }

  const charge =
    typeof paymentIntent.latest_charge === 'string'
      ? await this.stripe.charges.retrieve(paymentIntent.latest_charge, {
          expand: ['balance_transaction'],
        })
      : paymentIntent.latest_charge;

  if (!charge.balance_transaction) {
    return null;
  }

  const balanceTransaction =
    typeof charge.balance_transaction === 'string'
      ? await this.stripe.balanceTransactions.retrieve(
          charge.balance_transaction,
        )
      : charge.balance_transaction;

  return {
    stripeFee: balanceTransaction.fee / 100,
    netAmount: balanceTransaction.net / 100,
    chargeId: charge.id,
    balanceTransactionId: balanceTransaction.id,
  };
}
}
