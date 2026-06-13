import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import {
  Prisma,
  TransactionDirection,
  TransactionStatus,
  TransactionType,
  WithdrawalStatus,
} from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { WalletService } from 'src/modules/application/wallet/wallet.service';
import { AdminWalletQueryDto } from './dto/admin-wallet-query.dto';
import { WalletQueryDto } from 'src/modules/application/wallet/dto/wallet-query.dto';
import { AdminWalletEarningsQueryDto } from './dto/admin-wallet-earnings-query.dto';
import { AdminWalletWithdrawalsQueryDto } from './dto/admin-wallet-withdrawals-query.dto';
import { RecordPlatformPayoutDto } from './dto/record-platform-payout.dto';

@Injectable()
export class AdminWalletService implements OnModuleInit  {
  constructor(
    private readonly prisma: PrismaService,
    private readonly walletService: WalletService,
  ) { }


  async onModuleInit() {
    await this.ensurePlatformWallet();
  }

  private async ensurePlatformWallet(tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma;
    const existing = await db.platformWallet.findFirst();
    if (existing) return existing;
    return db.platformWallet.create({ data: {} });
  }

  async findAll(query: AdminWalletQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.WalletWhereInput = {
      ...(query.user_id ? { user_id: query.user_id } : {}),
      ...(query.search
        ? {
          user: {
            OR: [
              { username: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
              { name: { contains: query.search, mode: 'insensitive' } },
            ],
          },
        }
        : {}),
    };

    const [wallets, total] = await this.prisma.$transaction([
      this.prisma.wallet.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              name: true,
              type: true,
            },
          },
        },
      }),
      this.prisma.wallet.count({ where }),
    ]);

    return {
      success: true,
      data: wallets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(walletId: string) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { id: walletId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            name: true,
            type: true,
          },
        },
      },
    });

    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    return {
      success: true,
      data: wallet,
    };
  }

  async findByUser(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { user_id: userId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            name: true,
            type: true,
          },
        },
      },
    });

    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    return {
      success: true,
      data: wallet,
    };
  }

  async getWalletTransactions(walletId: string, query: WalletQueryDto) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { id: walletId },
      select: { id: true, user_id: true },
    });

    if (!wallet || !wallet.user_id) {
      throw new NotFoundException('Wallet not found');
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.TransactionWhereInput = {
      user_id: wallet.user_id,
      wallet_id: wallet.id,
      ...(query.type ? { type: query.type } : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const [transactions, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      success: true,
      data: transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }



  async recordPlatformPayout(adminUserId: string, dto: RecordPlatformPayoutDto) {
    if (!adminUserId) {
      throw new BadRequestException('adminUserId is required');
    }

    const amountDecimal = new Prisma.Decimal(dto.amount);
    if (amountDecimal.lte(0)) {
      throw new BadRequestException('Amount must be greater than zero');
    }

    return this.prisma.$transaction(async (tx) => {
      const platformWallet = await tx.platformWallet.findFirst();

      if (platformWallet?.available_for_withdraw?.lt(amountDecimal)) {
        throw new BadRequestException(
          'Insufficient platform available balance for this payout record',
        );
      }

      const updatedPlatformWallet = await tx.platformWallet.update({
        where: { id: platformWallet.id },
        data: {
          available_for_withdraw: { decrement: amountDecimal },
          total_withdrawals: { increment: amountDecimal },
        },
      });

      await tx.transaction.create({
        data: {
          user_id: adminUserId,
          type: TransactionType.PLATFORM_PAYOUT,
          direction: TransactionDirection.DEBIT,
          amount: amountDecimal,
          status: TransactionStatus.COMPLETED,
          reference_id: dto.reference_id,
          description:
            dto.description ??
            `Platform payout recorded manually${dto.reference_id ? ` (${dto.reference_id})` : ''
            }`,
        },
      });

      return {
        success: true,
        message: 'Platform payout recorded successfully',
        data: {
          platform_wallet: updatedPlatformWallet,
        },
      };
    });
  }

  async processWithdrawalRequest(requestId: string) {
    const data = await this.walletService.processRequest(requestId);
    if (!data.success) {
      throw new BadRequestException(`${data.message}`);
    }
    return {
      success: true,
      message: 'Withdrawal request processed successfully',
      data: data.data,
    }
  }

  async rejectWithdrawalRequest(requestId: string) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.withdrawalRequest.findUnique({
        where: { id: requestId },
      });

      if (!request) {
        throw new NotFoundException('Withdrawal request not found');
      }

      if (request.status === WithdrawalStatus.COMPLETED) {
        throw new BadRequestException('Completed withdrawal cannot be rejected');
      }

      if (
        request.status === WithdrawalStatus.REJECTED ||
        request.status === WithdrawalStatus.FAILED
      ) {
        return {
          success: true,
          message: 'Withdrawal request already in terminal rejected state',
          data: request,
        };
      }

      const wallet = await tx.wallet.upsert({
        where: { user_id: request.user_id },
        create: {
          user_id: request.user_id,
          currency: 'usd',
          available_for_withdraw: new Prisma.Decimal(0),
          pending_clearance: new Prisma.Decimal(0),
          total_earnings: new Prisma.Decimal(0),
          total_withdrawal: new Prisma.Decimal(0),
        },
        update: {},
      });

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          available_for_withdraw: { increment: request.amount },
        },
      });

      await tx.transaction.updateMany({
        where: {
          reference_id: request.id,
          type: TransactionType.WALLET_WITHDRAW,
          status: TransactionStatus.PENDING,
        },
        data: {
          status: TransactionStatus.FAILED,
          description: 'Wallet withdrawal rejected by admin',
        },
      });

      await tx.transaction.create({
        data: {
          user_id: request.user_id,
          wallet_id: wallet.id,
          type: TransactionType.WALLET_REFUND,
          direction: TransactionDirection.CREDIT,
          amount: request.amount,
          status: TransactionStatus.REFUNDED,
          reference_id: request.id,
          description: `Refund for rejected withdrawal ${request.id}`,
        },
      });

      const updated = await tx.withdrawalRequest.update({
        where: { id: request.id },
        data: {
          status: WithdrawalStatus.REJECTED,
          processed_at: new Date(),
        },
      });

      return {
        success: true,
        message: 'Withdrawal request rejected successfully',
        data: updated,
      };
    });
  }

  async getEarningsSummary() {
    // const [
    //   walletTotals,
    //   // totalTransactions, 
    //   // completedOrders,
    // ] = await Promise.all([
    //   this.prisma.wallet.aggregate({
    //     _sum: {
    //       available_for_withdraw: true,
    //       pending_clearance: true,
    //       total_earnings: true,
    //       total_withdrawal: true,
    //     },
    //   }),
    //   // this.prisma.transaction.count({
    //   //   where: {
    //   //     direction: TransactionDirection.CREDIT,
    //   //     status: TransactionStatus.COMPLETED,
    //   //   },
    //   // }),
    //   // this.prisma.order.count({
    //   //   where: { payment_status: 'completed' },
    //   // }),
    // ]);

    // platform wallet
    const platformWallet = await this.prisma.platformWallet.findFirst()

    return {
      success: true,
      data: {
        available_for_withdrawal: this.toNumber(
          platformWallet?.available_for_withdraw || 0,
        ),
        pending_earnings: this.toNumber(platformWallet?.pending_earnings || 0),
        total_earnings: this.toNumber(platformWallet?.total_earnings || 0),
        total_withdrawals: this.toNumber(platformWallet?.total_withdrawals || 0),
      },
    };
  }

  async getEarnings(query: AdminWalletEarningsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where = this.buildEarningsWhere(query);

    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          order_number: true,
          created_at: true,
          status: true,
          total: true,
          platform_fee: true,
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              name: true,
              type: true,
            },
          },
          order_user: {
            select: {
              id: true,
              username: true,
              email: true,
              name: true,
              type: true,
            }
          }
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      success: true,
      data: orders.map((order) => {
        const amount = Number(order.total ?? 0);
        const commissionPercent = Number(order.platform_fee ?? 0);
        const commissionAmount = (amount * commissionPercent) / 100;

        return {
          id: order.id,
          order_number: order.order_number,
          created_at: order.created_at,
          status: order.status,
          amount,
          commission_amount: commissionAmount,
          commission_percentage: commissionPercent,
          user: order.user,
          order_user: order.order_user,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async downloadEarningsCsv(query: AdminWalletEarningsQueryDto) {
    const where = this.buildEarningsWhere(query);

    const orders = await this.prisma.order.findMany({
      where,
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        order_number: true,
        created_at: true,
        status: true,
        total: true,
        platform_fee: true,
        user: {
          select: {
            username: true,
            email: true,
            name: true,
            type: true,
          },
        },
        order_user: {
          select: {
            username: true,
            email: true,
            name: true,
            type: true,
          },
        },
      },
    });

    const headers = [
      'Date',
      'Order Number',
      'Musician Name',
      'Musician Email',
      'Artist Name',
      'Artist Email',
      'Amount',
      'Commission Amount',
      'Commission Percentage',
      'Status',
    ];

    const rows = orders.map((order) => {
      const amount = Number(order.total ?? 0);
      const commissionPercent = Number(order.platform_fee ?? 0);
      const commissionAmount = (amount * commissionPercent) / 100;

      return [
        order.created_at.toISOString(),
        order.order_number ?? '',
        order.user?.name ?? order.user?.username ?? '',
        order.user?.email ?? '',
        order.order_user?.name ?? '',
        order.order_user?.email ?? '',
        amount.toFixed(2),
        commissionAmount.toFixed(2),
        commissionPercent.toFixed(0) + '%',
        order.status,
      ];
    });

    return {
      filename: `earnings-report-${new Date().toISOString().slice(0, 10)}.csv`,
      csv: this.buildCsv(headers, rows),
    };
  }

  async getWithdrawalsSummary() {
    const [
      walletTotals,
      completedCount,
      // pendingCount
    ] = await Promise.all([
      this.prisma.wallet.aggregate({
        _sum: {
          available_for_withdraw: true,
          total_withdrawal: true,
        },
      }),
      this.prisma.withdrawalRequest.count({
        where: { status: WithdrawalStatus.COMPLETED },
      }),
      // this.prisma.withdrawalRequest.count({
      //   where: { status: WithdrawalStatus.PENDING },
      // }),
    ]);

    return {
      success: true,
      data: {
        available_for_withdrawal: this.toNumber(
          walletTotals._sum.available_for_withdraw,
        ),
        total_withdrawals: this.toNumber(walletTotals._sum.total_withdrawal),
        successful_withdrawal_count: completedCount,
        // pending_withdrawal_count: pendingCount,
      },
    };
  }

  async getWithdrawals(query: AdminWalletWithdrawalsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where = this.buildWithdrawalWhere(query);

    const [requests, total] = await this.prisma.$transaction([
      this.prisma.withdrawalRequest.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { requested_at: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              name: true,
              type: true,
            },
          },
        },
      }),
      this.prisma.withdrawalRequest.count({ where }),
    ]);

    return {
      success: true,
      data: requests,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async downloadWithdrawalsCsv(query: AdminWalletWithdrawalsQueryDto) {
    const where = this.buildWithdrawalWhere(query);

    const requests = await this.prisma.withdrawalRequest.findMany({
      where,
      orderBy: { requested_at: 'desc' },
      include: {
        user: {
          select: {
            username: true,
            email: true,
            name: true,
            type: true,
          },
        },
      },
    });

    const headers = [
      'Requested At',
      'Processed At',
      'Request ID',
      'User Name',
      'User Email',
      'Role',
      'Amount',
      'Commission Amount',
      'Commission Percentage',
      'Status',
    ];

    const rows = requests.map((request) => [
      request.requested_at.toISOString(),
      request.processed_at ? request.processed_at.toISOString() : '',
      request.id,
      request.user?.name ?? request.user?.username ?? '',
      request.user?.email ?? '',
      request.user?.type ?? '',
      Number(request.amount ?? 0).toFixed(2),
      request.status,
    ]);

    return {
      filename: `withdrawals-report-${new Date().toISOString().slice(0, 10)}.csv`,
      csv: this.buildCsv(headers, rows),
    };
  }

  private buildEarningsWhere(
    query: AdminWalletEarningsQueryDto,
  ): Prisma.OrderWhereInput {
    const where: Prisma.OrderWhereInput = {
      payment_status: 'completed',
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.user_id) {
      where.service_owner_id = query.user_id;
    }

    if (query.role) {
      where.user = {
        is: {
          type: query.role,
        },
      };
    }

    if (query.search) {
      where.OR = [
        { order_number: { contains: query.search, mode: 'insensitive' } },
        {
          user: {
            is: {
              username: { contains: query.search, mode: 'insensitive' },
            },
          },
        },
        {
          user: {
            is: {
              email: { contains: query.search, mode: 'insensitive' },
            },
          },
        },
        {
          user: {
            is: {
              name: { contains: query.search, mode: 'insensitive' },
            },
          },
        },
      ];
    }

    const dateFilter = this.buildDateRangeFilter(query.date_from, query.date_to);
    if (dateFilter) {
      where.created_at = dateFilter;
    }

    return where;
  }

  private buildWithdrawalWhere(
    query: AdminWalletWithdrawalsQueryDto,
  ): Prisma.WithdrawalRequestWhereInput {
    const where: Prisma.WithdrawalRequestWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.user_id) {
      where.user_id = query.user_id;
    }

    if (query.search) {
      where.OR = [
        { id: { contains: query.search, mode: 'insensitive' } },
        {
          user: {
            username: { contains: query.search, mode: 'insensitive' },
          },
        },
        {
          user: {
            email: { contains: query.search, mode: 'insensitive' },
          },
        },
        {
          user: {
            name: { contains: query.search, mode: 'insensitive' },
          },
        },
      ];
    }

    const dateFilter = this.buildDateRangeFilter(query.date_from, query.date_to);
    if (dateFilter) {
      where.requested_at = dateFilter;
    }

    return where;
  }

  private buildDateRangeFilter(dateFrom?: string, dateTo?: string) {
    if (!dateFrom && !dateTo) {
      return undefined;
    }

    const filter: Prisma.DateTimeFilter = {};

    if (dateFrom) {
      filter.gte = new Date(dateFrom);
    }

    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      filter.lte = end;
    }

    return filter;
  }

  private toNumber(value?: Prisma.Decimal | number | null) {
    return Number(value ?? 0);
  }

  private buildCsv(headers: string[], rows: Array<Array<string | number>>) {
    const headerLine = headers.map((value) => this.escapeCsvValue(value)).join(',');
    const bodyLines = rows.map((row) =>
      row.map((value) => this.escapeCsvValue(value)).join(','),
    );
    return [headerLine, ...bodyLines].join('\n');
  }

  private escapeCsvValue(value: string | number) {
    const normalized = String(value ?? '');
    const escaped = normalized.replace(/"/g, '""');
    return `"${escaped}"`;
  }
}
