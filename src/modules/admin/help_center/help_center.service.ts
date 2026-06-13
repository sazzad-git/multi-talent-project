import { CreateHelpCenterDto } from "./dto/create-help_center.dto";
import { UpdateHelpCenterDto } from "./dto/update-help_center.dto";
import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

@Injectable()
export class HelpCenterService {
  async create(dto: CreateHelpCenterDto) {
    try {
      const helpData = await prisma.helpCenter.create({
        data: {
          ...dto,
          tags: dto.tags || [],
        },
      });
      return {
        success: true,
        message: 'Help Center article created successfully',
        data: helpData,
      }
    } catch (error) {
      return{
        success: false,
        message: 'Failed to create Help Center article',
      }
    }
  }

  async findAll(page = 1, limit = 10, search?: string) {

    // const where: any = keyword
    //   ? {
    //     OR: [
    //       { title: { contains: keyword, mode: 'insensitive' } },
    //       { description: { contains: keyword, mode: 'insensitive' } },
    //     ],
    //   }
    //   : {};

    // const [data, total] = await Promise.all([
    //   prisma.helpCenter.findMany({
    //     where,
    //     skip: (page - 1) * limit,
    //     take: limit,
    //     orderBy: { created_at: 'desc' },
    //   }),
    //   prisma.helpCenter.count({ where }),
    // ]);


    search = search?.trim(); // from query/body
    const pageSize = limit && limit > 0 ? limit : 10;
    const pageNumber = page && page > 0 ? page : 1;

    let where: any = {};

    if (search) {
      // First attempt: full string search
      where = {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { content: { contains: search, mode: 'insensitive' } },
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
            { content: { contains: word, mode: 'insensitive' } },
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
      }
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

  async update(id: string, dto: UpdateHelpCenterDto) {
    try {
      const updatedArticle = await prisma.helpCenter.update({ where: { id }, data: dto });
      return {
        success: true,
        message: 'Help Center article updated successfully',
        data: updatedArticle
      }
    } catch (error) {
      return{
        success: false,
        message: 'Failed to update Help Center article',
      }
    }
  }

  async remove(id: string) {
    const item = await prisma.helpCenter.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Help Center item not found');
    await prisma.helpCenter.delete({ where: { id } });
    return { 
      success: true,
      message: 'Deleted successfully' 
    };
  }

  // async uploadAttachment(id: string, file: Express.Multer.File) {
  //   // Save file path to DB (assuming attachments: String[] field)
  //   const item = await prisma.helpCenter.findUnique({ where: { id } });
  //   if (!item) throw new NotFoundException('Help Center item not found');
  //   const attachments = item.attachments ? [...item.attachments, file.path] : [file.path];
  //   return await prisma.helpCenter.update({
  //     where: { id },
  //     data: { attachments },
  //   });
  // }
}
