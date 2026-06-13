import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
} from '@nestjs/common';
import { HelpCenterService } from './help_center.service';
import { CreateHelpCenterDto } from './dto/create-help_center.dto';
import { UpdateHelpCenterDto } from './dto/update-help_center.dto';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';

@Controller('help-center')
export class HelpCenterController {
  constructor(private readonly helpCenterService: HelpCenterService) {}

  @ApiOperation({
    summary: 'Get all articles with pagination and keyword search',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Items per page',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search keyword for title/description',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of articles' })
  @Get()
  async findAll(
    @Query('page') page: string,
    @Query('limit') limit: string,
    @Query('search') search?: string,
  ) {
    const pageNumber = Number.parseInt(page) || 1;
    const limitNumber = Number.parseInt(limit) || 10;
    return await this.helpCenterService.findAll(
      pageNumber,
      limitNumber,
      search,
    );
  }

  @ApiOperation({ summary: 'Get one article by ID' })
  @ApiParam({ name: 'id', type: String, description: 'Article ID' })
  @ApiResponse({ status: 200, description: 'Article details' })
  @ApiResponse({ status: 404, description: 'Article not found' })
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return await this.helpCenterService.findOne(id);
  }
}
