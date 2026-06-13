import { CreateHelpCenterDto } from './dto/create-help_center.dto';
import { UpdateHelpCenterDto } from './dto/update-help_center.dto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

@Injectable()
export class HelpCenterService {
  async findAll(page = 1, limit = 10, search?: string) {
    search = search?.trim(); // from query/body
    const pageSize = limit && limit > 0 ? limit : 10;
    const pageNumber = page && page > 0 ? page : 1;

    let where: any = {};

    if (search) {
      // First attempt: full string search
      where = {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { short_description: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    let [data, total] = await Promise.all([
      prisma.helpCenter.findMany({
        where,
        skip: (pageNumber - 1) * pageSize,
        take: pageSize,
        orderBy: { created_at: 'desc' },
      }),
      prisma.helpCenter.count({ where }),
    ]);

    // If no results found → break search string into words
    if (search && total === 0) {
      const words = search.split(/\s+/).filter(Boolean);

      if (words.length > 0) {
        where = {
          OR: words.flatMap((word) => [
            { title: { contains: word, mode: 'insensitive' } },
            { short_description: { contains: word, mode: 'insensitive' } },
          ]),
        };

        [data, total] = await Promise.all([
          prisma.helpCenter.findMany({
            where,
            skip: (pageNumber - 1) * pageSize,
            take: pageSize,
            orderBy: { created_at: 'desc' },
          }),
          prisma.helpCenter.count({ where }),
        ]);
      }
    }

    return {
      success: true,
      message: 'Help Center articles retrieved successfully',
      data,
      pagination: {
        totalCount: total,
        currentPage: page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    };
  }

  async findOne(id: string) {
    const item = await prisma.helpCenter.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Help Center item not found');
    return {
      success: true,
      message: 'Help Center article retrieved successfully',
      data: item,
    };
  }
}
