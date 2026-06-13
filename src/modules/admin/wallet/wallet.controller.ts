import { Body, Controller, Get, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Response } from 'express';
import { Role } from 'src/common/guard/role/role.enum';
import { Roles } from 'src/common/guard/role/roles.decorator';
import { RolesGuard } from 'src/common/guard/role/roles.guard';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { WalletQueryDto } from 'src/modules/application/wallet/dto/wallet-query.dto';
import { Request } from 'express';
import { AdminWalletQueryDto } from './dto/admin-wallet-query.dto';
import { AdminWalletEarningsQueryDto } from './dto/admin-wallet-earnings-query.dto';
import { AdminWalletWithdrawalsQueryDto } from './dto/admin-wallet-withdrawals-query.dto';
import { RecordPlatformPayoutDto } from './dto/record-platform-payout.dto';
import { AdminWalletService } from './wallet.service';

@ApiBearerAuth()
@ApiTags('Admin Wallet')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/wallet')
export class AdminWalletController {
  constructor(private readonly adminWalletService: AdminWalletService) { }

  @ApiOperation({ summary: 'Get earnings summary cards' })
  @Get('earnings/summary')
  async getEarningsSummary() {
    return await this.adminWalletService.getEarningsSummary();
  }

  @ApiOperation({ summary: 'List earnings with filters and pagination' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'user_id', required: false })
  @ApiQuery({ name: 'role', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'date_from', required: false, description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'date_to', required: false, description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @Get('earnings')
  async getEarnings(@Query() query: AdminWalletEarningsQueryDto) {
    return this.adminWalletService.getEarnings(query);
  }

  @ApiOperation({ summary: 'Download earnings report as CSV' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'user_id', required: false })
  @ApiQuery({ name: 'role', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'date_from', required: false, description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'date_to', required: false, description: 'YYYY-MM-DD' })
  @Get('earnings/download')
  async downloadEarnings(
    @Query() query: AdminWalletEarningsQueryDto,
    @Res() res: Response,
  ) {
    const report = await this.adminWalletService.downloadEarningsCsv(query);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${report.filename}"`,
    );
    res.send(report.csv);
  }

  @ApiOperation({ summary: 'Get withdrawals summary cards' })
  @Get('withdrawals/summary')
  async getWithdrawalsSummary() {
    return this.adminWalletService.getWithdrawalsSummary();
  }

  @ApiOperation({ summary: 'List withdrawal requests with filters and pagination' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'user_id', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'date_from', required: false, description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'date_to', required: false, description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @Get('withdrawals')
  async getWithdrawals(@Query() query: AdminWalletWithdrawalsQueryDto) {
    return this.adminWalletService.getWithdrawals(query);
  }

  @ApiOperation({ summary: 'Download withdrawals report as CSV' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'user_id', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'date_from', required: false, description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'date_to', required: false, description: 'YYYY-MM-DD' })
  @Get('withdrawals/download')
  async downloadWithdrawals(
    @Query() query: AdminWalletWithdrawalsQueryDto,
    @Res() res: Response,
  ) {
    const report = await this.adminWalletService.downloadWithdrawalsCsv(query);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${report.filename}"`,
    );
    res.send(report.csv);
  }

  @ApiOperation({ summary: 'Approve withdrawal request by id' })
  @Post('withdrawals/:requestId/process')
  async processWithdrawalRequest(@Param('requestId') requestId: string) {
    return this.adminWalletService.processWithdrawalRequest(requestId);
  }

  @ApiOperation({ summary: 'Reject withdrawal request by id' })
  @Post('withdrawals/:requestId/reject')
  async rejectWithdrawalRequest(@Param('requestId') requestId: string) {
    return this.adminWalletService.rejectWithdrawalRequest(requestId);
  }

  @ApiOperation({
    summary:
      'Record a Stripe-dashboard platform payout into platform wallet and transactions',
  })
  @Post('platform/record-payout')
  async recordPlatformPayout(
    @Req() req: Request,
    @Body() dto: RecordPlatformPayoutDto,
  ) {
    return await this.adminWalletService.recordPlatformPayout(req.user.userId, dto);
  }

  @ApiOperation({ summary: 'List wallets' })
  @ApiQuery({ name: 'user_id', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @Get()
  async findAll(@Query() query: AdminWalletQueryDto) {
    return this.adminWalletService.findAll(query);
  }

  @ApiOperation({ summary: 'Get wallet by user id' })
  @Get('user/:userId')
  async findByUser(@Param('userId') userId: string) {
    return this.adminWalletService.findByUser(userId);
  }

  @ApiOperation({ summary: 'List wallet transactions' })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @Get(':walletId/transactions')
  async getWalletTransactions(
    @Param('walletId') walletId: string,
    @Query() query: WalletQueryDto,
  ) {
    return this.adminWalletService.getWalletTransactions(walletId, query);
  }

  @ApiOperation({ summary: 'Get wallet by id' })
  @Get(':walletId')
  async findOne(@Param('walletId') walletId: string) {
    return this.adminWalletService.findOne(walletId);
  }
}
