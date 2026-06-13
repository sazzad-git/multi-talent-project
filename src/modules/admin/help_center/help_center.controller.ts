import {
  Controller, Get, Post, Body, Patch, Param, Delete, Query, UseInterceptors, UploadedFile,
  UseGuards,
  BadRequestException
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiParam, ApiQuery, ApiBody, ApiResponse, ApiConsumes
} from '@nestjs/swagger';
import { HelpCenterService } from './help_center.service';
import { CreateHelpCenterDto } from './dto/create-help_center.dto';
import { UpdateHelpCenterDto } from './dto/update-help_center.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { Roles } from 'src/common/guard/role/roles.decorator';
import { Role } from 'src/common/guard/role/role.enum';
import { RolesGuard } from 'src/common/guard/role/roles.guard';
import appConfig from 'src/config/app.config';
import { SojebStorage } from 'src/common/lib/Disk/SojebStorage';

@ApiTags('Help Center')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/help-center')
export class HelpCenterController {
  constructor(private readonly service: HelpCenterService) {}

  @ApiOperation({ summary: 'Create a help center article' })
  @ApiBody({ type: CreateHelpCenterDto })
  @ApiResponse({ status: 201, description: 'Article created successfully' })
  @Post()
  async create(@Body() dto: CreateHelpCenterDto) {
    return await this.service.create(dto);
  }

  @ApiOperation({ summary: 'Get all articles with pagination and keyword search' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search keyword for title/description' })
  @ApiResponse({ status: 200, description: 'Paginated list of articles' })
  @Get()
  async findAll(
    @Query('page') page: string,
    @Query('limit') limit: string,
    @Query('search') search?: string,
  ) {
    const pageNumber = Number.parseInt(page) || 1;
    const limitNumber = Number.parseInt(limit) || 10;
    return await this.service.findAll(pageNumber, limitNumber, search);
  }


  // upload attachment for an article
  @ApiOperation({ summary: 'Upload attachment' })
  @ApiConsumes('multipart/form-data')
   @UseInterceptors(
    FileInterceptor('attachment',
      {
        storage: diskStorage({
          destination:
            appConfig().storageUrl.rootUrl + appConfig().storageUrl.attachment,
          filename: (req, file, cb) => {
            const randomName = Array(32)
              .fill(null)
              .map(() => Math.round(Math.random() * 16).toString(16))
              .join('');
            return cb(
              null,
              `${randomName}${file.originalname.replace(/\s+/g, '-')}`,
            );
          },
        }
        ),
        // storage: memoryStorage(),
        limits: {
          fileSize: 5 * 1024 * 1024, // 5MB in bytes
        },
      }
    ),
  )
  @Post('attachment')
  async uploadAttachment(@UploadedFile() attachment: Express.Multer.File) {
    if (!attachment) {
      throw new BadRequestException('No file uploaded');
    }
    return {
      success: true,
      message: 'File uploaded successfully',
      data: SojebStorage.url(appConfig().storageUrl.attachment + attachment.filename),
    };
  }


  @ApiOperation({ summary: 'Get one article by ID' })
  @ApiParam({ name: 'id', type: String, description: 'Article ID' })
  @ApiResponse({ status: 200, description: 'Article details' })
  @ApiResponse({ status: 404, description: 'Article not found' })
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return await this.service.findOne(id);
  }

  @ApiOperation({ summary: 'Update an article' })
  @ApiParam({ name: 'id', type: String, description: 'Article ID' })
  @ApiBody({ type: UpdateHelpCenterDto })
  @ApiResponse({ status: 200, description: 'Article updated successfully' })
  @ApiResponse({ status: 404, description: 'Article not found' })
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateHelpCenterDto) {
    return await this.service.update(id, dto);
  }

  @ApiOperation({ summary: 'Delete an article' })
  @ApiParam({ name: 'id', type: String, description: 'Article ID' })
  @ApiResponse({ status: 200, description: 'Article deleted successfully' })
  @ApiResponse({ status: 404, description: 'Article not found' })
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return await this.service.remove(id);
  }

  // @ApiOperation({ summary: 'Upload attachment for an article' })
  // @ApiParam({ name: 'id', type: String, description: 'Article ID' })
  // @ApiConsumes('multipart/form-data')
  // @ApiBody({
  //   schema: {
  //     type: 'object',
  //     properties: {
  //       file: {
  //         type: 'string',
  //         format: 'binary',
  //         description: 'Attachment file (image, pdf, etc.)',
  //       },
  //     },
  //   },
  // })
  // @ApiResponse({ status: 200, description: 'Attachment uploaded and linked to article' })
  // @ApiResponse({ status: 404, description: 'Article not found' })
  // @Post(':id/attachment')
  // @UseInterceptors(FileInterceptor('file', {
  //   storage: diskStorage({
  //     destination: './uploads/help_center',
  //     filename: (req, file, cb) => {
  //       cb(null, `${Date.now()}-${file.originalname}`);
  //     },
  //   }),
  //   limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  // }))
  // uploadAttachment(
  //   @Param('id') id: string,
  //   @UploadedFile() file: Express.Multer.File,
  // ) {
  //   return this.service.uploadAttachment(id, file);
  // }
}
