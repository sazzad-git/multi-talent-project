import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { UserRepository } from '../../../common/repository/user/user.repository';
import { DisputeStatus, OrderStatus } from '@prisma/client';

@Injectable()
export class PaymentTransactionService {
  constructor(private prisma: PrismaService) {}

  async findAll(user_id?: string) {
    try {
      const userDetails = await UserRepository.getUserDetails(user_id);

      const whereClause = {};
      if (userDetails.type == 'vendor') {
        whereClause['user_id'] = user_id;
      }

      const paymentTransactions = await this.prisma.paymentTransaction.findMany(
        {
          where: {
            ...whereClause,
          },
          select: {
            id: true,
            reference_number: true,
            status: true,
            provider: true,
            amount: true,
            currency: true,
            paid_amount: true,
            paid_currency: true,
            created_at: true,
            updated_at: true,
          },
        },
      );

      return {
        success: true,
        data: paymentTransactions,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async findOne(id: string, user_id?: string) {
    try {
      const userDetails = await UserRepository.getUserDetails(user_id);

      const whereClause = {};
      if (userDetails.type == 'vendor') {
        whereClause['user_id'] = user_id;
      }

      const paymentTransaction =
        await this.prisma.paymentTransaction.findUnique({
          where: {
            id: id,
            ...whereClause,
          },
          select: {
            id: true,
            reference_number: true,
            status: true,
            provider: true,
            amount: true,
            currency: true,
            paid_amount: true,
            paid_currency: true,
            created_at: true,
            updated_at: true,
          },
        });

      if (!paymentTransaction) {
        return {
          success: false,
          message: 'Payment transaction not found',
        };
      }

      return {
        success: true,
        data: paymentTransaction,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async remove(id: string, user_id?: string) {
    try {
      const userDetails = await UserRepository.getUserDetails(user_id);

      const whereClause = {};
      if (userDetails.type == 'vendor') {
        whereClause['user_id'] = user_id;
      }

      const paymentTransaction =
        await this.prisma.paymentTransaction.findUnique({
          where: {
            id: id,
            ...whereClause,
          },
        });

      if (!paymentTransaction) {
        return {
          success: false,
          message: 'Payment transaction not found',
        };
      }

      await this.prisma.paymentTransaction.delete({
        where: {
          id: id,
        },
      });

      return {
        success: true,
        message: 'Payment transaction deleted successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async createOrUpdatePlatformFee(dto: any) {
    try {
      const platformFee = await this.prisma.platformFee.findFirst();

      if (platformFee) {
        const updatedPlatformFee = await this.prisma.platformFee.update({
          where: {
            id: platformFee.id,
          },
          data: {
            ...dto,
          },
        });

        return {
          success: true,
          message: 'Platform fee updated successfully',
          data: updatedPlatformFee,
        };
      }

      const newPlatformFee = await this.prisma.platformFee.create({
        data: {
          ...dto,
        },
      });

      return {
        success: true,
        message: 'Platform fee created successfully',
        data: newPlatformFee,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async getPlatformFee() {
    try {
      const platformFee = await this.prisma.platformFee.findFirst();

      if (!platformFee) {
        return {
          success: false,
          message: 'Platform fee not found',
        };
      }

      return {
        success: true,
        message: 'Platform fee fetched successfully',
        data: platformFee,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async getAllEarnings(
    page?: number,
    limit?: number,
    days?: number,
    status?: string,
    search?: string,
  ) {
    try {
      const pageNumber = page && page > 0 ? Number(page) : 1;
      const pageSize = limit && limit > 0 ? Number(limit) : 10;
      const skip = (pageNumber - 1) * pageSize;

      const where: any = {
        payment_status: 'completed',
      };

      if (status) {
        where.status = status;
      }

      if (search) {
        where.user = {
          username: {
            contains: search,
            mode: 'insensitive',
          },
        };
      }

      if (days) {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days.toString()));
        startDate.setHours(0, 0, 0, 0);

        where.created_at = {
          gte: startDate,
        };
      }

      const [earnings, total] = await Promise.all([
        this.prisma.order.findMany({
          where,
          skip,
          take: pageSize,
          orderBy: {
            created_at: 'desc',
          },
          select: {
            id: true,
            created_at: true,
            total: true,
            platform_fee: true,
            status: true,
            user: {
              select: {
                id: true,
                username: true,
                type: true,
              },
            },
          },
        }),
        this.prisma.order.count({ where }),
      ]);

      return {
        success: true,
        message: 'Earnings fetched successfully',
        data: earnings,
        pagination: {
          total,
          page: pageNumber,
          limit: pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async getAllWithdrowalStates() {
    try {
      const [withdrawalStates, totalWithdrawalCount] = await Promise.all([
        this.prisma.wallet.aggregate({
          _sum: {
            available_for_withdraw: true,
            total_withdrawal: true,
            total_earnings: true,
            pending_clearance: true,
          },
        }),
        this.prisma.transaction.count({
          where: {
            type: 'WALLET_WITHDRAW',
          },
        }),
      ]);

      const formattedData = {
        available_for_withdraw: Number(
          withdrawalStates._sum.available_for_withdraw || 0,
        ).toFixed(2),
        total_withdrawal: Number(
          withdrawalStates._sum.total_withdrawal || 0,
        ).toFixed(2),
        total_earnings: Number(
          withdrawalStates._sum.total_earnings || 0,
        ).toFixed(2),
        pending_earnings: Number(
          withdrawalStates._sum.pending_clearance || 0,
        ).toFixed(2),
        total_withdrawal_count: totalWithdrawalCount,
      };

      return {
        success: true,
        message: 'Withdrowal states fetched successfully',
        data: formattedData,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch withdrawal states',
      };
    }
  }

  async getAllDespiuteStates() {
    try {
      const [
        totalDisputes, // Total disputes that reached admin (Escalated + Resolved)
        onGoingDisputes, // Currently active disputes (Pending + Escalated)
        resolveCauseCount, // Admin cancelled orders
        rejectCauseCount, // Admin continued orders
      ] = await Promise.all([
        // Total Disputes (Escalated history)
        this.prisma.orderDispute.count({
          where: {
            status: {
              in: ['ESCALATED_TO_ADMIN', 'RESOLVED_BY_ADMIN'],
            },
          },
        }),
        // Ongoing Disputes (Active)
        this.prisma.orderDispute.count({
          where: {
            status: {
              in: ['PENDING', 'ESCALATED_TO_ADMIN'],
            },
          },
        }),
        // Resolved (Admin Cancelled)
        this.prisma.orderDispute.count({
          where: {
            status: 'RESOLVED_BY_ADMIN',
            order: {
              status: 'cancelled',
            },
          },
        }),
        // Rejected (Admin Continued)
        this.prisma.orderDispute.count({
          where: {
            status: 'RESOLVED_BY_ADMIN',
            order: {
              status: {
                in: ['in_progress', 'completed', 'delivered'], // Statuses implying continuation
              },
            },
          },
        }),
      ]);

      return {
        success: true,
        message: 'Dispute states fetched successfully',
        data: {
          total_disputes: totalDisputes,
          ongoing_disputes: onGoingDisputes,
          resolve_cause_count: resolveCauseCount,
          reject_cause_count: rejectCauseCount,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch despiute states',
      };
    }
  }

  async getAllDisputeDetails(
    page?: number,
    limit?: number,
    days?: number,
    order_number?: string,
    status?: string,
  ) {
    try {
      const take = limit || 10;
      const skip = (page - 1) * limit;

      const whereCondition: any = {};

      if (days) {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days.toString()));
        startDate.setHours(0, 0, 0, 0);

        whereCondition.created_at = {
          gte: startDate,
        };
      }

      if (order_number) {
        whereCondition.order_number = {
          contains: order_number,
          mode: 'insensitive',
        };
      }

      if (status) {
        whereCondition.status = status;
      }

      // Filter orders that have disputes
      whereCondition.disputes = {
        some: {},
      };

      const [orders, total] = await this.prisma.$transaction([
        this.prisma.order.findMany({
          where: whereCondition,
          select: {
            id: true,
            order_number: true,
            created_at: true,
            delivery_time: true,
            total: true,
            status: true,
            disputes: {
              select: {
                id: true,
                dispute_number: true,
                status: true,
              },
            },
            order_user: {
              select: {
                id: true,
                username: true,
              },
            },
            user: {
              select: {
                id: true,
                username: true,
              },
            },
            service: {
              select: {
                id: true,
                title: true,
              },
            },
            conversation: {
              select: {
                id: true,
              },
            },
          },
          orderBy: {
            created_at: 'desc',
          },
          skip,
          take,
        }),
        this.prisma.order.count({
          where: whereCondition,
        }),
      ]);

      return {
        success: true,
        message: 'Orders fetched successfully',
        data: orders,
        meta: {
          total: total,
          totalPage: Math.ceil(total / limit),
          page,
          limit,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch orders',
      };
    }
  }
}
