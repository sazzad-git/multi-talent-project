import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  UseGuards,
  Req,
  BadRequestException,
  Query,
} from '@nestjs/common';
import { ConversationService } from './conversation.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { RolesGuard } from '../../../common/guard/role/roles.guard';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { Role } from '../../../common/guard/role/role.enum';
import { Roles } from '../../../common/guard/role/roles.decorator';

import { Request } from 'express';
import { FindAllOrderPageConversationDto } from './dto/find-order-page-conversation.dto';

@ApiBearerAuth()
@ApiTags('Conversation')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('chat/conversation')
export class ConversationController {
  constructor(private readonly conversationService: ConversationService) {}

  @ApiOperation({ summary: 'Create conversation' })
  @Post()
  async create(
    @Body() createConversationDto: CreateConversationDto,
    @Req() req: Request,
  ) {
    try {
      createConversationDto.creator_id = req?.user?.userId;
      const conversation = await this.conversationService.create(
        createConversationDto,
      );
      return conversation;
    } catch (error) {
      // return {
      //   success: false,
      //   message: error.message,
      // };
      throw new BadRequestException(
        'Validation failed. Please check your input.',
      );
    }
  }

  @ApiOperation({ summary: 'Create conversation' })
  @Post('dumy')
  async createDumy(
    @Body() createConversationDto: CreateConversationDto,
    @Req() req: Request,
  ) {
    try {
      createConversationDto.creator_id = req?.user?.userId;
      const conversation = await this.conversationService.createDumy(
        createConversationDto,
      );
      return conversation;
    } catch (error) {
      // return {
      //   success: false,
      //   message: error.message,
      // };
      throw new BadRequestException(
        'Validation failed. Please check your input.',
      );
    }
  }

  // @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get all conversations' })
  @Get()
  async findAll(
    @Req() req: Request,
    @Query()
    query: { conversation_id?: string; limit?: number; cursor?: string },
  ) {
    const user_id = req.user.userId;
    // const conversation_id = query.conversation_id as string;
    const limit = Math.min(query.limit ? Number(query.limit) : 10, 50);
    const cursor = query.cursor as string;

    return await this.conversationService.findAll(user_id, limit, cursor);
  }

  @ApiOperation({ summary: 'Get all order page conversations' })
  @Get('order-pages')
  async findAllOrderPage(
    @Req() req: Request,
    @Query() findAllOrderPageConversationDto: FindAllOrderPageConversationDto,
  ) {
    const user_id = req.user.userId;
    return await this.conversationService.findAllOrderPage(
      user_id,
      findAllOrderPageConversationDto,
    );
  }

  @ApiOperation({ summary: 'Get a conversation by id' })
  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: Request) {
    return await this.conversationService.findOne(id, req.user.userId);
  }

  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Delete a conversation' })
  @Delete(':id')
  async remove(@Param('id') id: string) {
    try {
      const conversation = await this.conversationService.remove(id);
      return conversation;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
