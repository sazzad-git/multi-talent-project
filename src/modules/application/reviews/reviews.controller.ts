import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Req,
  UseGuards,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { Request } from 'express';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { Public } from 'src/common/guard/public';

@ApiTags('Reviews')
@UseGuards(JwtAuthGuard)
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @ApiOperation({ summary: 'Create a review' })
  @ApiResponse({ status: 201, description: 'Review created' })
  @Post()
  async create(@Body() createReviewDto: CreateReviewDto, @Req() req: Request) {
    createReviewDto.reviewed_by_id = req?.user?.userId;
    return await this.reviewsService.create(createReviewDto);
  }

  @ApiOperation({ summary: 'Get all reviews by service id' })
  @ApiResponse({ status: 200, description: 'List of reviews' })
  @Public()
  @Get('/services/:service_id')
  async findAll(@Param('service_id') service_id: string, @Query() query: any) {
    const page = parseInt(query?.page) || 1;
    const limit = parseInt(query.limit) || 10;

    return this.reviewsService.findAll(service_id, page, limit);
  }

  @ApiOperation({ summary: 'Get all reviews by order id' })
  @ApiResponse({ status: 200, description: 'List of reviews' })
  @Public()
  @Get('/order/:order_id')
  async findAllOrderReview(
    @Param('order_id') order_id: string,
    @Query() query: any,
  ) {
    // console.log(order_id);
    const page = parseInt(query?.page) || 1;
    const limit = parseInt(query.limit) || 10;

    return this.reviewsService.findAllOrderReview(order_id, page, limit);
  }

  @ApiOperation({
    summary: 'Get all reviews for a user with count and average rating',
  })
  @ApiParam({ name: 'user_id', type: String })
  @ApiResponse({ status: 200, description: 'User review stats' })
  @Public()
  @Get('/user/:user_id/stats')
  async getUserReviewsStats(@Param('user_id') user_id: string) {
    return await this.reviewsService.getUserReviewsStats(user_id);
  }

  @ApiOperation({ summary: 'Get a review by ID' })
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({ status: 200, description: 'Review details' })
  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return await this.reviewsService.findOne(id);
  }

  @ApiOperation({ summary: 'Update a review' })
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({ status: 200, description: 'Review updated' })
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateReviewDto: UpdateReviewDto,
    @Req() req: Request,
  ) {
    return await this.reviewsService.update(
      id,
      updateReviewDto,
      req?.user?.userId,
    );
  }

  @ApiOperation({ summary: 'Delete a review' })
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({ status: 200, description: 'Review deleted' })
  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: Request) {
    return await this.reviewsService.remove(id, req?.user?.userId);
  }
}
