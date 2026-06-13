import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  Get,
  Query,
} from '@nestjs/common';
import { ReportedServiceService } from './reported_service.service';
import { CreateReportedServiceDto } from './dto/create-reported-service.dto';
import { Request } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { Roles } from 'src/common/guard/role/roles.decorator';
import { Role } from 'src/common/guard/role/role.enum';
import { RolesGuard } from 'src/common/guard/role/roles.guard';

@ApiTags('Reported Service')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reported-service')
export class ReportedServiceController {
  constructor(
    private readonly reportedServiceService: ReportedServiceService,
  ) {}

  @ApiOperation({ summary: 'Report a service' })
  @Post()
  async create(
    @Body() createReportedServiceDto: CreateReportedServiceDto,
    @Req() req: Request,
  ) {
    return await this.reportedServiceService.create(
      createReportedServiceDto,
      req.user.userId,
    );
  }

  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get reported services' })
  @Get('all')
  async findAllReportedServices(
    @Query('search') search?: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
  ) {
    return await this.reportedServiceService.findAllReportedServices(
      search,
      page,
      limit,
    );
  }
}
