import { Controller, Post, Req, Headers, UseGuards, Get } from '@nestjs/common';
import { StripeService } from './stripe.service';
import { Request } from 'express';
import { TransactionRepository } from '../../../common/repository/transaction/transaction.repository';
import { Prisma, PrismaClient } from '@prisma/client';
import { ConversationService } from 'src/modules/chat/conversation/conversation.service';
import { DateHelper } from 'src/common/helper/date.helper';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import Stripe from 'stripe';
import { PrismaService } from 'src/prisma/prisma.service';


@Controller('payment/stripe')
export class StripeController {
  constructor(
    private readonly stripeService: StripeService,
    private prisma: PrismaService,
  ) { }

  @Post('webhook')
  async handleWebhook(
    @Headers('stripe-signature') signature: string,
    @Req() req: Request,
  ) {
    try {
      const raw =
        (req as any).rawBody && Buffer.isBuffer((req as any).rawBody)
          ? (req as any).rawBody
          : Buffer.isBuffer(req.body)
            ? (req.body as Buffer)
            : undefined;
      const payload =
        raw?.toString('utf8') ??
        (typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body ?? {}));

      const event = await this.stripeService.handleWebhook(payload, signature);

      // console.log(event)

      // Handle events
      switch (event.type) {
        case 'customer.created':
          console.log('Customer created event received');
          break;
        // if onboarding is successful, update the user's is_onboarded to true
        case 'account.updated':
          const account = event.data.object as Stripe.Account;
          await this.stripeService.handleAccountUpdated(account);
          break;
        case 'payment_intent.created':
          break;
        case 'payment_intent.succeeded':
          const paymentIntent = event.data.object;
          console.log('metadata => ', JSON.stringify(paymentIntent, null, 2));

          // 1️⃣ Get the charge ID
          // const chargeId = paymentIntent.latest_charge;
          // const chargeDetails = await this.stripeService.getChargeDetails(
          //   chargeId as string,
          // );
          // const chargeId = paymentIntent.latest_charge;
          // const chargeDetails = await this.stripeService.getChargeDetails(
          //   chargeId as string,
          // );

          if (paymentIntent?.metadata?.payment_type === 'tip') {
           await this.stripeService.handleTip(paymentIntent);
          } else if (paymentIntent?.metadata?.payment_type === 'extra_service') {
            await this.stripeService.handleExtraServicePayment(paymentIntent);
          } else if (paymentIntent?.metadata?.payment_type === 'order') {
           await this.stripeService.handleOrderPayment(paymentIntent); 
          }

          // const amount = paymentIntent.amount / 100; // Amount in dollars

          // await TransactionRepository.createTransaction({
          //   booking_id: null,
          //   amount: amount,
          //   currency: paymentIntent.currency,
          //   reference_number: paymentIntent.id,
          //   status: 'succeeded',
          // });
          break;
        case 'payment_intent.payment_failed':
          const failedPaymentIntent = event.data.object;
          // Update transaction status in database
          await TransactionRepository.updateTransaction({
            reference_number: failedPaymentIntent.id,
            status: 'failed',
            raw_status: failedPaymentIntent.status,
          });
          break;
        case 'payment_intent.canceled':
          const canceledPaymentIntent = event.data.object;
          // Update transaction status in database
          await TransactionRepository.updateTransaction({
            reference_number: canceledPaymentIntent.id,
            status: 'canceled',
            raw_status: canceledPaymentIntent.status,
          });
          break;
        case 'payment_intent.requires_action':
          const requireActionPaymentIntent = event.data.object;
          // Update transaction status in database
          await TransactionRepository.updateTransaction({
            reference_number: requireActionPaymentIntent.id,
            status: 'requires_action',
            raw_status: requireActionPaymentIntent.status,
          });
          break;
        case 'payout.paid':
          const paidPayout = event.data.object;
          console.log(paidPayout);
          break;
        case 'payout.failed':
          const failedPayout = event.data.object;
          console.log(failedPayout);
          break;
        default:
          console.log(`Unhandled event type ${event.type}`);
      }

      return { received: true };
    } catch (error) {
      console.error('Webhook error', error);
      return { received: false };
    }
  }

  // create customer
  @UseGuards(JwtAuthGuard)
  @Post('create-customer')
  async createCustomer(@Req() req: Request) {
    const userId = req?.user?.userId;
    const customerId = await this.stripeService.createCustomer(userId);
    return {
      success: true,
      message: 'Customer created successfully',
      customerId: customerId,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('onboarding-link')
  async createOnboardingLink(@Req() req: Request) {
    return await this.stripeService.createOnboardingLink(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('dashboard-login-link')
  async getStripeDashboardLoginLink(@Req() req: Request) {
    return await this.stripeService.getStripeDashboardLoginLink(
      req.user.userId,
    );
  }

  // @UseGuards(JwtAuthGuard)
  // @Get('bank-accounts')
  // async getPlatformBankAccounts(){
  //   return await this.stripeService.getPlatformBankAccounts();
  // }

  @Post('add-top-up')
  async addTopUp() {
    await this.stripeService.addTopUp();
    return {
      success: true,
      message: 'Top-up added successfully',
    };
  }
}
