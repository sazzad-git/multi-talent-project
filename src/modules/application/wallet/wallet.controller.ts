import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { WalletService } from './wallet.service';
import { CreateWithdrawalDto } from './dto/create-withdrawal.dto';
import { WalletQueryDto } from './dto/wallet-query.dto';
import { WalletWithdrawalQueryDto } from './dto/wallet-withdrawal-query.dto';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { PayForOrderDto } from './dto/pay-for-order.dto';

@UseGuards(JwtAuthGuard)
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  /**
   * Return current user's wallet; create one if missing.
   */
  @Get()
  async getMyWallet(@Req() req: Request) {
    const wallet = await this.walletService.getOrCreateWallet(req.user.userId);
    return {
      success: true,
      data: wallet,
    };
  }

  /**
   * Pay for a order using wallet balance.
   */
  @Post('pay')
  async payForOrder(@Req() req: Request, @Body() body: PayForOrderDto) {
    return await this.walletService.payForOrder({
      userId: req.user.userId,
      orderId: body.orderId,
    });
  }

  /**
   * Return paginated wallet transactions for current user.
   */
  @Get('transactions')
  async getWalletTransactions(@Req() req: Request, @Query() query: WalletQueryDto) {
    return await this.walletService.getWalletTransactions(req.user.userId, query);
  }

  /**
   * Return paginated withdrawal requests for current user.
   */
  @Get('withdraw-requests')
  async getWithdrawalRequests(
    @Req() req: Request,
    @Query() query: WalletWithdrawalQueryDto,
  ) {
    return await this.walletService.getMyWithdrawalRequests(req.user.userId, query);
  }

  /**
   * Create a new withdrawal request for current user.
   */
  @Post('withdraw')
  async requestWithdrawal(@Req() req: Request, @Body() dto: CreateWithdrawalDto) {
    return await this.walletService.requestWithdrawal(req.user.userId, dto.amount);
  }
}
