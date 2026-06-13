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
  Req,
} from '@nestjs/common';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../common/guard/role/role.enum';
import { Roles } from '../../../common/guard/role/roles.decorator';
import { RolesGuard } from '../../../common/guard/role/roles.guard';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { OrderStatus } from '@prisma/client';
import { UpdateMemberStatusDto } from './dto/update-member-status.dto';

@ApiBearerAuth()
@ApiTags('User')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('admin/user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @ApiResponse({ description: 'Create a user' })
  @Post()
  async create(@Body() createUserDto: CreateUserDto) {
    try {
      const user = await this.userService.create(createUserDto);
      return user;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @ApiResponse({ description: 'Get all users' })
  @Get()
  async findAll(
    @Query() query: { q?: string; type?: string; approved?: string },
  ) {
    try {
      const q = query.q;
      const type = query.type;
      const approved = query.approved;

      const users = await this.userService.findAll({ q, type, approved });
      return users;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // Get all musician
  @Roles(Role.ADMIN)
  @Get('musician')
  async findAllMusician(
    @Query('search') searchQuery?: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 12,
  ) {
    try {
      const pageNumber = Number(page) || 1;
      const limitNumber = Number(limit) || 12;

      const user = await this.userService.findAllMusician(
        searchQuery,
        pageNumber,
        limitNumber,
      );
      return user;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  //get all musician service
  @Get('musician-services')
  async findAllMusicianService(@Req() req: any) {
    try {
      const id = req.user.userId;
      const Services = await this.userService.findAllServiceById(id);
      return Services;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // get all orders info by musician
  @Get('orders-info')
  async findMusicianOderInfo(@Req() req: any) {
    try {
      const id = req.user.userId;
      const getAllOrderInfo = await this.userService.findAllOrderInfo(id);
      return getAllOrderInfo;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all order info',
      };
    }
  }

  // get all musician states
  @Get('info-states')
  async findMusicianInfo(@Req() req: any) {
    try {
      const id = req.user.userId;
      const userInfo = await this.userService.findUserInfo(id);
      return userInfo;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // get all musician service by user id
  @Roles(Role.ADMIN)
  @Get('services/:id')
  async findAllServiceById(@Param('id') id: string) {
    try {
      const Services = await this.userService.findAllServiceById(id);
      return Services;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // user service info by userId
  @Roles(Role.ADMIN)
  @Get('info/:id')
  async findUserInfo(@Param('id') id: string) {
    try {
      const userInfo = await this.userService.findUserInfo(id);
      return userInfo;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // user portfolio, experience, certifications by userId
  @Roles(Role.ADMIN)
  @Get('details/:id')
  async FindDetails(@Param('id') id: string) {
    try {
      const userDetails = await this.userService.findUserDetails(id);
      return userDetails;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get user details',
      };
    }
  }

  //Get all Orders top dashboard info by userId
  @Roles(Role.ADMIN)
  @Get('orders/info/:id')
  async findOderInfo(@Param('id') id: string) {
    try {
      const getAllOrderInfo = await this.userService.findAllOrderInfo(id);
      return getAllOrderInfo;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all order info',
      };
    }
  }

  // Get all order history details by userId
  @Roles(Role.ADMIN)
  @Get('order/history/:id')
  async FindAllOrderDetails(
    @Param('id') id: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('status') status?: OrderStatus,
  ) {
    try {
      const pageNumber = Number(page) || 1;
      const limitNumber = Number(limit) || 10;

      const getAllOrderDetails = await this.userService.getAllOrderDetails(
        id,
        pageNumber,
        limitNumber,
        status,
      );
      return {
        success: true,
        message: 'Get all order details successfully',
        ...getAllOrderDetails,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all order details',
      };
    }
  }

  // get user reviews by userId
  @Roles(Role.ADMIN)
  @Get('reviews/:id')
  async findUserReviews(@Param('id') id: string) {
    try {
      const userReviews = await this.userService.findUserReviews(id);
      return userReviews;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get user reviews',
      };
    }
  }

  // get all musicians earning
  @Roles(Role.ADMIN)
  @Get('musician-earning/:id')
  async findMusicianEarning(
    @Param('id') id: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('status') status?: string,
  ) {
    try {
      const pageNumber = Number(page) || 1;
      const limitNumber = Number(limit) || 10;

      const getAllOrderInfo = await this.userService.findMusicianEarning(
        id,
        pageNumber,
        limitNumber,
        from,
        to,
        status,
      );
      return getAllOrderInfo;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get musician earning',
      };
    }
  }

  // Get all Artist
  @Roles(Role.ADMIN)
  @Get('artist')
  async findAllArtist(
    @Query('search') searchQuery?: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 12,
  ) {
    try {
      const pageNumber = Number(page) || 1;
      const limitNumber = Number(limit) || 12;

      const result = await this.userService.findAllArtist(
        searchQuery,
        pageNumber,
        limitNumber,
      );
      return result;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // Get all artist dashboard info
  @Roles(Role.ADMIN)
  @Get('artist/info/:id')
  async findArtistInfo(@Param('id') id: string) {
    try {
      const artistInfo = await this.userService.findArtistInfo(id);
      return artistInfo;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get artist info',
      };
    }
  }

  // get all artist orders
  @Roles(Role.ADMIN)
  @Get('artist/order/:id')
  async FindAllUserOrderDetails(
    @Param('id') id: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('status') status?: OrderStatus,
  ) {
    try {
      const pageNumber = Number(page) || 1;
      const limitNumber = Number(limit) || 10;
      const getAllOrderDetails = await this.userService.findArtistAllOrders(
        id,
        pageNumber,
        limitNumber,
        status,
      );
      return {
        success: true,
        message: 'Get all order details successfully',
        ...getAllOrderDetails,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all order details',
      };
    }
  }

  // get all artist reviews by artist userId
  @Roles(Role.ADMIN)
  @Get('artist/reviews/:id')
  async findArtistReviews(@Param('id') id: string) {
    try {
      const userReviews = await this.userService.findArtistReviews(id);
      return userReviews;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get user reviews',
      };
    }
  }

  // Get artist all billing history
  @Roles(Role.ADMIN)
  @Get('artist-billing/:id')
  async findArtistBillingHistory(
    @Param('id') id: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('order_number') order_number?: string,
  ) {
    try {
      const artistBillingHistory =
        await this.userService.findArtistBillingHistory(
          id,
          page,
          limit,
          from,
          to,
          order_number,
        );
      return artistBillingHistory;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get artist billing history',
      };
    }
  }

  // Warn, Ban, Suspend
  @Roles(Role.ADMIN)
  @ApiResponse({ description: 'Warn, Ban, Suspend a User' })
  @Patch('warn-ban')
  async updateMemberStatus(
    @Body() updateMemberStatusDto: UpdateMemberStatusDto,
  ) {
    const updateStatus = await this.userService.updateMemberStatus(
      updateMemberStatusDto.userId,
      updateMemberStatusDto.status,
    );
    return updateStatus;
  }

  // Get all orders
  @Roles(Role.ADMIN)
  @Get('orders')
  async findAllOrders(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('days') days?: string,
    @Query('order_number') order_number?: string,
    @Query('status') status?: string,
  ) {
    try {
      const orders = await this.userService.findAllOrders(
        page,
        limit,
        from,
        to,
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

  // Get all orders all counts
  @Roles(Role.ADMIN)
  @Get('orders/counts')
  async findAllOrdersCounts() {
    try {
      const ordersCounts = await this.userService.findAllOrdersCounts();
      return ordersCounts;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all orders counts',
      };
    }
  }

  // Get all messages by conversationId
  @Roles(Role.ADMIN)
  @Get('messages/:coversation_id')
  async findAllMessages(@Param('coversation_id') coversation_id: string) {
    try {
      const messages = await this.userService.findAllMessages(coversation_id);
      return messages;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all messages',
      };
    }
  }

  // Get a order details by conversation id
  @Roles(Role.ADMIN)
  @Get('order-details/:id')
  async findOrderDetails(@Param('id') id: string) {
    try {
      const orderDetails = await this.userService.findOrderDetails(id);
      return orderDetails;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get order details',
      };
    }
  }

  // Get a message details by message id
  @Roles(Role.ADMIN)
  @Get('single-message/:id')
  async findMessage(@Param('id') id: string) {
    try {
      const message = await this.userService.findMessage(id);
      return message;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get message details',
      };
    }
  }

  // Get a requirement message details by conversation id
  @Roles(Role.ADMIN)
  @Get('requirement-message/:conversation_id')
  async findRequirementMessage(
    @Param('conversation_id') conversation_id: string,
  ) {
    try {
      const message =
        await this.userService.findRequirementMessage(conversation_id);
      return message;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get requirement message details',
      };
    }
  }

  // Get order details by order id
  @Roles(Role.ADMIN)
  @Get('order/:id')
  async getOrderDetails(@Param('id') id: string) {
    try {
      const order = await this.userService.findOrder(id);
      return order;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get order details',
      };
    }
  }

  // Get musician and artist info by order id
  @Roles(Role.ADMIN)
  @Get('musician-artist-info/:id')
  async findMusicianArtistInfo(@Param('id') id: string) {
    try {
      const musicianArtistInfo =
        await this.userService.findMusicianArtistInfo(id);
      return musicianArtistInfo;
    } catch (error) {
      return {
        success: false,
        message: 'failed to get musician artist info',
      };
    }
  }

  // approve user
  @Roles(Role.ADMIN)
  @ApiResponse({ description: 'Approve a user' })
  @Post(':id/approve')
  async approve(@Param('id') id: string) {
    try {
      const user = await this.userService.approve(id);
      return user;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // reject user
  @Roles(Role.ADMIN)
  @ApiResponse({ description: 'Reject a user' })
  @Post(':id/reject')
  async reject(@Param('id') id: string) {
    try {
      const user = await this.userService.reject(id);
      return user;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @ApiResponse({ description: 'Get a user by id' })
  @Get(':id')
  async findOne(@Param('id') id: string) {
    try {
      const user = await this.userService.findOne(id);
      return user;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    try {
      const user = await this.userService.update(id, updateUserDto);
      return user;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    try {
      const user = await this.userService.remove(id);
      return user;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
