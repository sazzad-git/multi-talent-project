import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { ServiceService } from './service.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/common/guard/role/roles.decorator';
import { Role } from 'src/common/guard/role/role.enum';
import { RolesGuard } from 'src/common/guard/role/roles.guard';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';

@ApiBearerAuth()
@ApiTags('Service')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/service')
export class ServiceController {
  constructor(private readonly serviceService: ServiceService) {}

  @Get('all')
  getAllService(
    @Query('search') searchQuery?: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
  ) {
    const pageNumber = Number(page) || 1;
    const limitNumber = Number(limit) || 10;
    return this.serviceService.getAllService(
      searchQuery,
      pageNumber,
      limitNumber,
    );
  }

  @Get('daily-earnings/:userId')
  async getDailyEarnings(
    @Param('userId') userId: string,
    @Query('days', new DefaultValuePipe(7), ParseIntPipe) days: number,
  ) {
    return this.serviceService.getDailyCompletionReport(userId, days);
  }

  // gell all musicians earnigns states
  @Get('musicians-earnings/states')
  getMusiciansEarningsStates() {
    return this.serviceService.getMusiciansEarningsStates();
  }

  @Get(':id')
  getOneService(@Param('id') id: string) {
    return this.serviceService.getOneService(id);
  }

  // Get Reviewrs
  @Get('reviewers/:id')
  getReviewersByService(@Param('id') id: string) {
    return this.serviceService.getReviewersByService(id);
  }

  // Delete service
  @Delete('delete/:id')
  deleteService(@Param('id') id: string) {
    return this.serviceService.deleteService(id);
  }

  //disable a service by service id
  @Patch('disable/:id')
  disableService(@Param('id') id: string) {
    return this.serviceService.disableService(id);
  }

  // enable a service by service id
  @Patch('enable/:id')
  enableService(@Param('id') id: string) {
    return this.serviceService.enableService(id);
  }

  // warn a service by service id
  @Patch('warn/:id')
  warnService(@Param('id') id: string) {
    return this.serviceService.warnService(id);
  }

  // Post Extra service
  // @Post('extra/:id')
  // postExtraServiceById(@Param('id') id: string) {
  //   return this.serviceService.postExtraServiceById(id);
  // }
}
