import {
  Controller,
  Get,
  Param,
  Delete,
  UseGuards,
  Req,
  Post,
  Body,
  Query,
} from '@nestjs/common';
import { PaymentTransactionService } from './payment-transaction.service';
import { PlatformFeeDto } from './dto/platform-fee.dto';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiQuery,
} from '@nestjs/swagger';
import { RolesGuard } from '../../../common/guard/role/roles.guard';
import { JwtAuthGuard } from '../../../modules/auth/guards/jwt-auth.guard';
import { Role } from '../../../common/guard/role/role.enum';
import { Roles } from '../../../common/guard/role/roles.decorator';
import { Request } from 'express';

@ApiBearerAuth()
@ApiTags('Payment transaction')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/payment-transaction')
export class PaymentTransactionController {
  constructor(
    private readonly paymentTransactionService: PaymentTransactionService,
  ) {}

  @ApiOperation({ summary: 'Get all packages' })
  @Get()
  async findAll(@Req() req: Request) {
    try {
      const user_id = req.user.userId;

      const paymentTransactions =
        await this.paymentTransactionService.findAll(user_id);

      return paymentTransactions;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // Add platform free
  @ApiOperation({ summary: 'Create or update platform fee' })
  @Post('platform-fee')
  async createOrUpdatePlatformFee(@Body() dto: PlatformFeeDto) {
    return await this.paymentTransactionService.createOrUpdatePlatformFee(dto);
  }

  @ApiOperation({ summary: 'Get platform fee' })
  @Get('platform-fee')
  async getPlatformFee() {
    return await this.paymentTransactionService.getPlatformFee();
  }

  // Get all earnings
  @ApiOperation({ summary: 'Get all earnings' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({
    name: 'days',
    required: false,
    description: 'Filter by last N days (e.g., 1, 7, 30)',
  })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'search', required: false })
  @Get('earnings')
  async getAllEarnings(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('days') days?: number,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return await this.paymentTransactionService.getAllEarnings(
      page,
      limit,
      days,
      status,
      search,
    );
  }

  // Get all withdrowal states
  @ApiOperation({ summary: 'Get all withdrowal states' })
  @Get('withdrowal-states')
  async getAllWithdrowalStates() {
    return await this.paymentTransactionService.getAllWithdrowalStates();
  }

  // Get all despiute states
  @ApiOperation({ summary: 'Get all despiute states' })
  @Get('despiute-states')
  async getAllDespiuteStates() {
    return await this.paymentTransactionService.getAllDespiuteStates();
  }

  // get all dispute details
  @ApiOperation({ summary: 'Get all dispute details' })
  @Get('dispute-details')
  async findAllOrders(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('days') days?: number,
    @Query('order_number') order_number?: string,
    @Query('status') status?: string,
  ) {
    try {
      const orders = await this.paymentTransactionService.getAllDisputeDetails(
        page,
        limit,
        days,
        order_number,
        status,
      );
      return orders;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all orders',
      };
    }
  }

  @ApiOperation({ summary: 'Get one package' })
  @Get(':id')
  async findOne(@Req() req: Request, @Param('id') id: string) {
    try {
      const user_id = req.user.userId;

      const paymentTransaction = await this.paymentTransactionService.findOne(
        id,
        user_id,
      );

      return paymentTransaction;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Delete(':id')
  async remove(@Req() req: Request, @Param('id') id: string) {
    try {
      const user_id = req.user.userId;

      const paymentTransaction = await this.paymentTransactionService.remove(
        id,
        user_id,
      );

      return paymentTransaction;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
