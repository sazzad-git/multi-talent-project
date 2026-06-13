import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from 'src/common/guard/role/role.enum';
import { Roles } from 'src/common/guard/role/roles.decorator';
import { RolesGuard } from 'src/common/guard/role/roles.guard';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { UpdateWithdrawalStatusDto } from './dto/update-withdrawal-status.dto';
import { WithdrawalRequestQueryDto } from './dto/withdrawal-request-query.dto';
import { WithdrawalRequestService } from './withdrawal-request.service';

/**
 * Admin endpoints for withdrawal request review and processing.
 */
@ApiBearerAuth()
@ApiTags('Admin Withdrawal Request')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/withdrawal-requests')
export class WithdrawalRequestController {
  constructor(
    private readonly withdrawalRequestService: WithdrawalRequestService,
  ) {}

  /**
   * Return paginated withdrawal requests.
   */
  @ApiOperation({ summary: 'List withdrawal requests' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'user_id', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @Get()
  async findAll(@Query() query: WithdrawalRequestQueryDto) {
    return this.withdrawalRequestService.findAll(query);
  }

  /**
   * Return one withdrawal request by id.
   */
  @ApiOperation({ summary: 'Get withdrawal request details' })
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.withdrawalRequestService.findOne(id);
  }

  /**
   * Update withdrawal request status.
   */
  @ApiOperation({ summary: 'Update withdrawal request status' })
  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateWithdrawalStatusDto,
  ) {
    return this.withdrawalRequestService.updateStatus(id, dto);
  }

  /**
   * Manually trigger next pending request to processing.
   */
  @ApiOperation({ summary: 'Process next pending withdrawal request' })
  @Post('process-next')
  async processNextPending() {
    return this.withdrawalRequestService.processNextPending();
  }
}
