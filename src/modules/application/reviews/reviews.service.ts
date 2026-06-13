import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';

const prisma = new PrismaClient();

@Injectable()
export class ReviewsService {
  async create(createReviewDto: CreateReviewDto) {
    const order = await prisma.order.findUnique({
      where: { id: createReviewDto.order_id },
    });
    if (!order) throw new NotFoundException('Order not found');

    if (order.status !== 'completed') {
      throw new NotFoundException(
        'Cannot review an order that is not completed',
      );
    }

    createReviewDto.service_id = order.service_id;
    const service = await prisma.service.findUnique({
      where: { id: createReviewDto.service_id },
    });

    if (!service) throw new NotFoundException('Service not found');
    createReviewDto.service_owner_id = service.user_id;

    // check if user has already reviewed this service for this order
    const existingReview = await prisma.review.findFirst({
      where: {
        service_id: createReviewDto.service_id,
        order_id: createReviewDto.order_id,
        reviewed_by_id: createReviewDto.reviewed_by_id,
      },
    });

    if (existingReview)
      throw new NotFoundException(
        'User has already reviewed this service for this order',
      );

    const review = await prisma.review.create({
      data: createReviewDto as {
        rating: number;
        comment?: string;
        reviewed_by_id: string;
        service_owner_id: string;
        service_id: string;
      },
    });

    const old_reviews_count = service.total_reviews || 0;
    const old_average_rating = service.average_rating || 0;
    const new_reviews_count = old_reviews_count + 1;
    const new_average_rating =
      (old_average_rating * old_reviews_count + createReviewDto.rating) /
      new_reviews_count;

    await prisma.service.update({
      where: { id: createReviewDto.service_id },
      data: {
        total_reviews: new_reviews_count,
        average_rating: new_average_rating,
      },
    });

    // now update the service owner's total reviews count and the avarage rating
    const user = await prisma.user.findUnique({
      where: { id: service.user_id },
    });
    // calculate new average rating for user
    const user_old_reviews_count = user.total_reviews || 0;
    const user_old_average_rating = user.average_rating || 0;
    const user_new_reviews_count = user_old_reviews_count + 1;
    const user_new_average_rating =
      (user_old_average_rating * user_old_reviews_count +
        createReviewDto.rating) /
      user_new_reviews_count;

    await prisma.user.update({
      where: { id: service.user_id },
      data: {
        total_reviews: user_new_reviews_count,
        average_rating: user_new_average_rating,
      },
    });

    return {
      message: 'Review created successfully',
      data: review,
    };
  }

  async findAll(service_id: string, page: number = 1, limit: number = 10) {
    const where = service_id ? { service_id } : {};

    const reviews = await prisma.review.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
    });

    const total = await prisma.review.count({ where });

    return {
      message: 'Reviews fetched successfully',
      data: reviews,
      pagination: {
        currentPage: page,
        limit,
        totalReviews: total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findAllOrderReview(
    order_id: string,
    page: number = 1,
    limit: number = 10,
  ) {
    const where = order_id ? { order_id } : {};
    // console.log(where);

    const reviews = await prisma.review.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
    });

    console.log(reviews);

    const total = await prisma.review.count({ where });

    return {
      message: 'Reviews fetched successfully',
      data: reviews,
      pagination: {
        currentPage: page,
        limit,
        totalReviews: total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findOne(id: string) {
    const review = await prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');
    return review;
  }

  async update(id: string, updateReviewDto: UpdateReviewDto, userId: string) {
    const review = await prisma.review.findUnique({
      where: { id, reviewed_by_id: userId },
    });
    if (!review) throw new NotFoundException('Review not found');
    const updatedReview = await prisma.review.update({
      where: { id },
      data: updateReviewDto,
    });

    // adjust service stats if rating changed
    if (updateReviewDto.rating && updateReviewDto.rating !== review.rating) {
      const service = await prisma.service.findUnique({
        where: { id: review.service_id },
      });
      if (service) {
        const old_reviews_count = service.total_reviews || 0;
        const old_average_rating = service.average_rating || 0;
        let new_average_rating = old_average_rating;
        if (old_reviews_count > 0) {
          new_average_rating =
            (old_average_rating * old_reviews_count -
              review.rating +
              updateReviewDto.rating) /
            old_reviews_count;
        }
        await prisma.service.update({
          where: { id: review.service_id },
          data: {
            average_rating: new_average_rating,
          },
        });
      }
    }

    return {
      message: 'Review updated successfully',
      data: updatedReview,
    };
  }

  async remove(id: string, userId: string) {
    const review = await prisma.review.findUnique({
      where: { id, reviewed_by_id: userId },
    });
    if (!review) throw new NotFoundException('Review not found');
    await prisma.review.delete({ where: { id } });
    // adjust service stats
    const service = await prisma.service.findUnique({
      where: { id: review.service_id },
    });
    if (service) {
      const old_reviews_count = service.total_reviews || 0;
      const old_average_rating = service.average_rating || 0;
      const new_reviews_count = Math.max(0, old_reviews_count - 1);
      let new_average_rating = 0;
      if (new_reviews_count > 0) {
        new_average_rating =
          (old_average_rating * old_reviews_count - review.rating) /
          new_reviews_count;
      }
      await prisma.service.update({
        where: { id: review.service_id },
        data: {
          total_reviews: new_reviews_count,
          average_rating: new_average_rating,
        },
      });
    }
    return { message: 'Review deleted successfully' };
  }

  async getUserReviewsStats(user_id: string) {
    const result = await prisma.review.aggregate({
      where: { service_owner_id: user_id },
      _count: {
        _all: true,
      },
      _avg: {
        rating: true,
      },
    });

    return {
      message: 'User review stats fetched successfully',
      data: {
        totalReviews: result._count._all,
        averageRating: result._avg.rating || 0,
      },
    };
  }
}
