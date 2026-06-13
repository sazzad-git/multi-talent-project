import {
  Controller,
  Get,
  Post,
  Body,
  UseInterceptors,
  ParseFilePipe,
  UploadedFiles,
  UseGuards,
  Req,
  Param,
  Query,
} from '@nestjs/common';
import { Request } from 'express';
import { memoryStorage } from 'multer';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ApiTags } from '@nestjs/swagger';
import { WebsiteInfoService } from './website-info.service';
import { CreateWebsiteInfoDto } from './dto/create-website-info.dto';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { Roles } from '../../../common/guard/role/roles.decorator';
import { RolesGuard } from '../../../common/guard/role/roles.guard';
import { JwtAuthGuard } from '../../../modules/auth/guards/jwt-auth.guard';
import { Role } from '../../../common/guard/role/role.enum';

@ApiBearerAuth()
@ApiTags('Website Info')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/website-info')
export class WebsiteInfoController {
  constructor(private readonly websiteInfoService: WebsiteInfoService) {}

  @ApiOperation({ summary: 'Update website info' })
  @Post()
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'logo', maxCount: 1 },
        { name: 'favicon', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
      },
    ),
  )
  async create(
    @Req() req: Request,
    @Body() createWebsiteInfoDto: CreateWebsiteInfoDto,
    @UploadedFiles(
      new ParseFilePipe({
        fileIsRequired: false,
      }),
    )
    files: {
      logo?: Express.Multer.File;
      favicon?: Express.Multer.File;
    },
  ) {
    try {
      const websiteInfo = await this.websiteInfoService.create(
        createWebsiteInfoDto,
        files,
      );
      return websiteInfo;
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while updating the website info.',
      };
    }
  }

  @ApiOperation({ summary: 'Get website info' })
  @Get()
  async findAll() {
    try {
      const websiteInfo = await this.websiteInfoService.findAll();
      return websiteInfo;
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while fetching the website info.',
      };
    }
  }

  // Get device info by user id
  @ApiOperation({ summary: 'Get device info by user id' })
  @Get('device-info')
  async getDeviceInfo(@Req() req: Request) {
    try {
      const deviceInfo = await this.websiteInfoService.getDeviceInfo(
        req.user.userId,
      );
      return deviceInfo;
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while fetching the device info.',
      };
    }
  }

  // Get dashboard states
  @ApiOperation({ summary: 'Get dashboard states' })
  @Get('dashboard-states')
  async getDashboardStates() {
    try {
      const dashboardStates =
        await this.websiteInfoService.getDashboardStates();
      return dashboardStates;
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while fetching the dashboard states.',
      };
    }
  }

  // get all revenue growth
  @ApiOperation({ summary: 'Get all revenue growth' })
  @Get('revenue-growth')
  async getAllRevenueGrowth(@Query('month') month?: number) {
    try {
      const allRevenueGrowth =
        await this.websiteInfoService.getAllRevenueGrowth(month);
      return allRevenueGrowth;
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while fetching the all revenue growth.',
      };
    }
  }

  // Get all recent services posted users
  @ApiOperation({ summary: 'Get all recent services posted users' })
  @Get('services-users')
  async getRecentServicesPostedUsers(@Query('take') take?: number) {
    try {
      const recentServicesPostedUsers =
        await this.websiteInfoService.getRecentServicesPostedUsers(take);
      return recentServicesPostedUsers;
    } catch (error) {
      return {
        success: false,
        message:
          'An error occurred while fetching the recent services posted users.',
      };
    }
  }

  // Get all recent transection
  @ApiOperation({ summary: 'Get all recent transection' })
  @Get('transactions')
  async getRecentTransactions(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('days') days?: number,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    try {
      const recentTransactions =
        await this.websiteInfoService.getRecentTransactions(
          page,
          limit,
          days,
          type,
          status,
          search,
        );
      return recentTransactions;
    } catch (error) {
      return {
        success: false,
        message: 'An error occurred while fetching the recent transactions.',
      };
    }
  }
}
