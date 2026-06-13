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
  UploadedFiles,
  UseInterceptors,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  BadRequestException,
} from '@nestjs/common';
import { OrderService } from './order.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import {
  FileFieldsInterceptor,
  FileInterceptor,
} from '@nestjs/platform-express';
import { extname } from 'path';
import { diskStorage, memoryStorage } from 'multer';
import appConfig from 'src/config/app.config';
import { UpdateRequirementsDto } from './dto/update-requirements.dto';
import { SojebStorage } from 'src/common/lib/Disk/SojebStorage';
import { error } from 'console';
import { TimeExtensionDto } from './dto/time-extension.dto';
import { FindAllOrdersDto } from './dto/find-all.dto';
import { Max } from 'class-validator';

@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('order')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  async create(@Body() createOrderDto: CreateOrderDto, @Req() req: Request) {
    createOrderDto.order_user_id = req?.user?.userId;
    return await this.orderService.create(createOrderDto);
  }

  // @Get()
  // async findAll(
  //   @Req() req: Request,
  //   @Query() findAllOrdersDto: FindAllOrdersDto,
  // ) {
  //   findAllOrdersDto.user_id = req?.user?.userId;
  //   return await this.orderService.findAll(req?.user?.userId, findAllOrdersDto);
  // }

  // get pending requirements orders
  @Get('pending-requirements')
  async getPendingRequirements(@Req() req: Request) {
    return await this.orderService.getPendingRequirements(req?.user?.userId);
  }

  // get pending requirements orders
  @Get('pending-requirements/:order_id')
  async getPendingRequirementsById(
    @Param('order_id') order_id: string,
    @Req() req: Request,
  ) {
    return await this.orderService.getPendingRequirementsById(
      order_id,
      req?.user?.userId,
    );
  }

  @Get('payment-intent/:order_id')
  async getPaymentIntent(@Param('order_id') order_id: string) {
    return await this.orderService.getPaymentIntent(order_id);
  }

  // @Patch('update-requirements/:order_id')
  // @UseInterceptors(
  //   FileFieldsInterceptor(
  //     [
  //       { name: 'upload_reference_tracks', maxCount: 10 }, // Handle up to 10 files
  //     ],
  //     {
  //       storage: diskStorage({
  //         destination:
  //           appConfig().storageUrl.rootUrl + appConfig().storageUrl.attachment,
  //         filename: (req, file, cb) => {
  //           const randomName = Array(32)
  //             .fill(null)
  //             .map(() => Math.round(Math.random() * 16).toString(16))
  //             .join('');
  //           return cb(
  //             null,
  //             `${randomName}${file.originalname.replace(/\s+/g, '-')}`,
  //           );
  //         },
  //       }),
  //       fileFilter: (req, file, cb) => {
  //         if (file.fieldname === 'upload_reference_tracks') {
  //           // Validate the file size (max 500MB)
  //           if (file.size > 500 * 1024 * 1024) {
  //             return cb(new Error('File size should not exceed 500MB'), false);
  //           }

  //           // Validate that it's a file (no other checks, since we only care about size)
  //           if (!file.mimetype) {
  //             return cb(new Error('File type is not supported'), false);
  //           }
  //         }
  //         cb(null, true); // Accept the file
  //       },
  //     },
  //   ),
  // )
  // async updateRequirements(
  //   @Body() updateRequirementsDto: UpdateRequirementsDto, // Use the DTO here for file handling
  //   @UploadedFiles() files: { upload_reference_tracks: Express.Multer.File[] },
  //   @Param('order_id') order_id: string,
  //   @Req() req: Request,
  // ) {
  //   try {
  //     updateRequirementsDto.upload_reference_tracks =
  //       files?.upload_reference_tracks?.map((value) => value.filename);
  //     updateRequirementsDto.order_id = order_id;
  //     updateRequirementsDto.user_id = req?.user?.userId;

  //     // console.log(updateRequirementsDto.upload_reference_tracks)
  //     return await this.orderService.updateRequirements(updateRequirementsDto);
  //   } catch (error) {
  //     files?.upload_reference_tracks?.forEach(async (file) => {
  //       await SojebStorage.delete(
  //         appConfig().storageUrl.attachment + file.filename,
  //       );
  //     });

  //     throw error;
  //   }
  // }

  @Patch('update-requirements/:order_id')
  @UseInterceptors(
    FileFieldsInterceptor([{ name: 'upload_reference_tracks', maxCount: 10 }], {
      storage: memoryStorage(),
      limits: { fileSize: 500 * 1024 * 1024 }, // 500MB each
      fileFilter: (req, file, cb) => {
        if (file.fieldname === 'upload_reference_tracks' && !file.mimetype) {
          return cb(new Error('File type is not supported'), false);
        }
        cb(null, true);
      },
    }),
  )
  async updateRequirements(
    @Body() updateRequirementsDto: UpdateRequirementsDto,
    @UploadedFiles() files: { upload_reference_tracks?: Express.Multer.File[] },
    @Param('order_id') order_id: string,
    @Req() req: Request,
  ) {
    const uploadedKeys: string[] = [];
    const uploadedNames: string[] = [];

    try {
      const refTracks = files?.upload_reference_tracks || [];

      for (const file of refTracks) {
        if (file.size > 500 * 1024 * 1024) {
          throw new BadRequestException('File size should not exceed 500MB');
        }

        const generatedFilename = `${Date.now()}-${Math.random()
          .toString(16)
          .slice(2)}${extname(file.originalname)}`;

        const key = `${appConfig().storageUrl.attachment}${generatedFilename}`;

        await SojebStorage.put(key, file.buffer);
        uploadedKeys.push(key);
        uploadedNames.push(generatedFilename);
      }

      updateRequirementsDto.upload_reference_tracks = uploadedNames;
      updateRequirementsDto.order_id = order_id;
      updateRequirementsDto.user_id = req?.user?.userId;

      return await this.orderService.updateRequirements(updateRequirementsDto);
    } catch (error) {
      await Promise.all(uploadedKeys.map((key) => SojebStorage.delete(key)));
      throw error;
    }
  }

  // earning overview
  @Get('earning-overview')
  async earningOverview(@Req() req: Request) {
    return await this.orderService.earningOverview(req?.user?.userId);
  }

  // order history with filters and pagination
  @Get('order-history')
  async orderHistory(
    @Req() req: Request,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number = 1,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number = 10,
  ) {
    if (limit > 20)
      throw new BadRequestException('Limit must be less than or equal to 20');
    if (limit < 1)
      throw new BadRequestException('Limit must be greater than or equal to 1');
    if (page < 1)
      throw new BadRequestException('Page must be greater than or equal to 1');
    return await this.orderService.orderHistory(req?.user?.userId, page, limit);
  }

  // Seller requests a time extension
  @Post(':id/request-time-extension')
  async requestTimeExtension(
    @Param('id') orderId: string,
    @Body() timeExtensionDto: TimeExtensionDto,
    @Req() req: Request, // Logged-in user ID (seller)
  ) {
    return await this.orderService.requestTimeExtension(
      orderId,
      req?.user?.userId,
      timeExtensionDto,
    );
  }

  // Buyer approves the time extension
  @Patch(':id/approve-time-extension/:time_extension_id')
  async approveTimeExtension(
    @Param('id') orderId: string,
    @Param('time_extension_id') time_extension_id: string,
    @Req() req: Request, // Logged-in user ID (seller)
  ) {
    return this.orderService.approveTimeExtension(
      orderId,
      req?.user?.userId,
      time_extension_id,
    );
  }

  // Buyer rejects the time extension
  @Patch(':id/reject-time-extension/:time_extension_id')
  async rejectTimeExtension(
    @Param('id') orderId: string,
    @Param('time_extension_id') time_extension_id: string,
    @Req() req: Request,
  ) {
    return this.orderService.rejectTimeExtension(
      orderId,
      req?.user?.userId,
      time_extension_id,
    );
  }

  // Seller delivers the order (upload files, update history)
  @Post(':id/deliver')
  @UseInterceptors(FileInterceptor('files')) // Handle file uploads
  async deliverOrder(
    @Param('id') orderId: string,
    @Body('userId') userId: string, // Logged-in user ID (seller)
    @UploadedFiles() files: Express.Multer.File[], // Files uploaded during delivery
  ) {
    return this.orderService.deliverOrder(orderId, userId, files);
  }

  // Buyer requests revisions (update history and status)
  @Post(':id/request-revisions')
  @UseInterceptors(FileInterceptor('files')) // Handle file uploads
  async requestRevisions(
    @Param('id') orderId: string,
    @Body('userId') userId: string, // Logged-in user ID (buyer)
    @UploadedFiles() files: Express.Multer.File[], // Files uploaded during revisions
    @Body('notes') notes: string,
  ) {
    return this.orderService.requestRevisions(orderId, userId, files, notes);
  }

  // Approve delivery or revision (release funds)
  @Post(':id/approve')
  async approveOrder(
    @Param('id') orderId: string,
    @Body('userId') userId: string, // Logged-in user ID (buyer)
  ) {
    return this.orderService.approveDeliveryOrRevision(orderId, userId);
  }

  // @Get(':id/order-time')
  // testTime(@Param('id') orderId: string){
  //   return this.orderService.testTime(orderId)
  // }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: Request) {
    return await this.orderService.findOne(id, req?.user?.userId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateOrderDto: UpdateOrderDto) {
    return this.orderService.update(+id, updateOrderDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.orderService.remove(+id);
  }
}
