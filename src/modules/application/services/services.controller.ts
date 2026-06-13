import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
  UseGuards,
  Req,
  DefaultValuePipe,
  ParseIntPipe,
  ParseEnumPipe,
  ParseArrayPipe,
  UploadedFile,
} from '@nestjs/common';
import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import {
  FileFieldsInterceptor,
  FileInterceptor,
  FilesInterceptor,
} from '@nestjs/platform-express';
import { diskStorage, memoryStorage } from 'multer';
import { unlink } from 'fs';
import appConfig from 'src/config/app.config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from 'src/modules/auth/guards/optional-jwt-auth.guard';
import { Request } from 'express';
import { Public } from 'src/common/guard/public';
import { UpdateServiceStatusDto } from './dto/update-service-status.dto';
import { UserService } from 'src/modules/admin/user/user.service';
import { OrderStatus } from '@prisma/client';
import { extname } from 'path';
import { SojebStorage } from 'src/common/lib/Disk/SojebStorage';

@ApiTags('Services')
@Controller('services')
export class ServicesController {
  constructor(
    private readonly servicesService: ServicesService,
    private readonly userService: UserService,
  ) {}

  @Post('single')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
      },
    }),
  )
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    const generatedFilename = `${Date.now()}${extname(file.originalname)}`;
    await SojebStorage.put(generatedFilename, file.buffer);
    const url = SojebStorage.url(generatedFilename);
    return {
      message: 'File uploaded successfully',
      filename: file.filename,
      path: file.path,
      url,
    };
  }

  // @ApiBearerAuth()
  // @UseGuards(JwtAuthGuard)
  // @Post()
  // @UseInterceptors(
  //   FileFieldsInterceptor(
  //     [
  //       { name: 'thumbnails', maxCount: 5 },
  //       { name: 'audio_demos', maxCount: 5 },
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
  //         if (file.fieldname === 'thumbnails') {
  //           // Validate thumbnails file size (max 5MB)
  //           if (file.size > 5 * 1024 * 1024) {
  //             return cb(
  //               new Error('Thumbnails file size should not exceed 5MB'),
  //               false,
  //             );
  //           }

  //           // Validate that it's an image
  //           if (!file.mimetype.startsWith('image/')) {
  //             return cb(new Error('Thumbnails should be images'), false);
  //           }
  //         }

  //         if (file.fieldname === 'audio_demos') {
  //           // Validate audio_demos file size (max 20MB)
  //           if (file.size > 20 * 1024 * 1024) {
  //             return cb(
  //               new Error('Audio demos file size should not exceed 20MB'),
  //               false,
  //             );
  //           }

  //           // Validate that it's an audio file
  //           if (!file.mimetype.startsWith('audio/')) {
  //             return cb(new Error('Audio demos should be audio files'), false);
  //           }
  //         }
  //         cb(null, true); // Accept the file
  //       },
  //     },
  //   ),
  // )
  // async create(
  //   @Body() createServiceDto: CreateServiceDto,
  //   @UploadedFiles()
  //   files: {
  //     thumbnails?: Express.Multer.File[];
  //     audio_demos?: Express.Multer.File[];
  //   },
  //   @Req() req: Request,
  // ) {
  //   // Attach the authenticated user's ID to the DTO
  //   createServiceDto.user_id = req?.user?.userId;
  //   // const { thumbnails, audio_demos } = files;
  //   const thumbnails = files?.thumbnails;
  //   const audio_demos = files?.audio_demos;

  //   // Validate if both arrays have the same length
  //   if (thumbnails && audio_demos && thumbnails.length !== audio_demos.length) {
  //     // Delete all files if lengths do not match
  //     this.deleteFiles(thumbnails);
  //     this.deleteFiles(audio_demos);
  //     throw new BadRequestException(
  //       'Thumbnails and audio demos must have the same length',
  //     );
  //   }

  //   // If files are invalid, remove them from the system
  //   const audioFiles = audio_demos?.filter((f) =>
  //     f.mimetype.startsWith('audio/'),
  //   );
  //   const thumbnailFiles = thumbnails?.filter((f) =>
  //     f.mimetype.startsWith('image/'),
  //   );

  //   if (audioFiles && audioFiles.length !== audio_demos.length) {
  //     this.deleteFiles(audio_demos); // Delete invalid audio files
  //     throw new BadRequestException('Invalid audio files detected');
  //   }

  //   if (thumbnailFiles && thumbnailFiles.length !== thumbnails.length) {
  //     this.deleteFiles(thumbnails); // Delete invalid thumbnail files
  //     throw new BadRequestException('Invalid thumbnail files detected');
  //   }

  //   if (
  //     thumbnails &&
  //     audio_demos &&
  //     audioFiles.length !== thumbnailFiles.length
  //   ) {
  //     this.deleteFiles(audioFiles);
  //     this.deleteFiles(thumbnailFiles);
  //     throw new BadRequestException(
  //       'Thumbnails and audio demos must have the same length',
  //     );
  //   }

  //   createServiceDto.thumbnails = thumbnailFiles?.map((f) => f.filename) || [];
  //   createServiceDto.audio_demos = audioFiles?.map((f) => f.filename) || [];

  //   return await this.servicesService.create(createServiceDto);
  // }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post()
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'thumbnails', maxCount: 5 },
        { name: 'audio_demos', maxCount: 5 },
      ],
      {
        storage: memoryStorage(),
        fileFilter: (req, file, cb) => {
          if (
            file.fieldname === 'thumbnails' &&
            !file.mimetype.startsWith('image/')
          ) {
            return cb(new Error('Thumbnails should be images'), false);
          }

          if (
            file.fieldname === 'audio_demos' &&
            !file.mimetype.startsWith('audio/')
          ) {
            return cb(new Error('Audio demos should be audio files'), false);
          }

          cb(null, true);
        },
      },
    ),
  )
  async create(
    @Body() createServiceDto: CreateServiceDto,
    @UploadedFiles()
    files: {
      thumbnails?: Express.Multer.File[];
      audio_demos?: Express.Multer.File[];
    },
    @Req() req: Request,
  ) {
    createServiceDto.user_id = req?.user?.userId;

    const thumbnails = files?.thumbnails || [];
    const audio_demos = files?.audio_demos || [];

    if (
      thumbnails.length &&
      audio_demos.length &&
      thumbnails.length !== audio_demos.length
    ) {
      throw new BadRequestException(
        'Thumbnails and audio demos must have the same length',
      );
    }

    const invalidThumb = thumbnails.some(
      (f) => !f.mimetype.startsWith('image/'),
    );
    const invalidAudio = audio_demos.some(
      (f) => !f.mimetype.startsWith('audio/'),
    );

    if (invalidThumb) {
      throw new BadRequestException('Invalid thumbnail files detected');
    }

    if (invalidAudio) {
      throw new BadRequestException('Invalid audio files detected');
    }

    if (thumbnails.some((f) => f.size > 5 * 1024 * 1024)) {
      throw new BadRequestException(
        'Thumbnails file size should not exceed 5MB',
      );
    }

    if (audio_demos.some((f) => f.size > 20 * 1024 * 1024)) {
      throw new BadRequestException(
        'Audio demos file size should not exceed 20MB',
      );
    }

    const uploadedThumbKeys: string[] = [];
    const uploadedAudioKeys: string[] = [];
    const thumbnailNames: string[] = [];
    const audioNames: string[] = [];

    try {
      for (const file of thumbnails) {
        const generatedFilename = `${Date.now()}-${Math.random().toString(16).slice(2)}${extname(file.originalname)}`;
        const key = `${appConfig().storageUrl.attachment}${generatedFilename}`;

        await SojebStorage.put(key, file.buffer);
        uploadedThumbKeys.push(key);
        thumbnailNames.push(generatedFilename);
      }

      for (const file of audio_demos) {
        const generatedFilename = `${Date.now()}-${Math.random().toString(16).slice(2)}${extname(file.originalname)}`;
        const key = `${appConfig().storageUrl.attachment}${generatedFilename}`;

        await SojebStorage.put(key, file.buffer);
        uploadedAudioKeys.push(key);
        audioNames.push(generatedFilename);
      }

      createServiceDto.thumbnails = thumbnailNames;
      createServiceDto.audio_demos = audioNames;

      return await this.servicesService.create(createServiceDto);
    } catch (error) {
      await Promise.all([
        ...uploadedThumbKeys.map((key) => SojebStorage.delete(key)),
        ...uploadedAudioKeys.map((key) => SojebStorage.delete(key)),
      ]);
      throw error;
    }
  }

  @Public()
  @Get()
  async findAll(
    // use pipe to validate and parse the page and limit values
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('talent') talent?: string | string[],
    @Query('category') category?: string | string[],
    @Query('genres') genres?: string | string[],
    @Query('sound_type') sound_type?: string | string[],
    @Query('min_price') min_price?: number,
    @Query('max_price') max_price?: number,
    // sort by, best_selling, recommended, new_arrivals validate with enum default to empty string
    @Query(
      'sort_by',
      new DefaultValuePipe(''),
      new ParseEnumPipe(['best_selling', 'recommended', 'new_arrivals', '']),
    )
    sort_by?: 'best_selling' | 'recommended' | 'new_arrivals' | '',

    // seller type, new_arrivals, rising_talent, top_rated can multiple value
    // seller speaks
    // seller_availability
    // delivery_time
    @Query('seller_type') seller_type?: string,
    @Query('seller_availability') seller_availability?: string,
    @Query('seller_speaks') seller_speaks?: string,
    @Query('delivery_time') delivery_time?: string,
    // search
    @Query('search') search?: string,
  ) {
    // Parse price values and handle NaN/undefined from query
    const parsedMinPrice = min_price ? Number(min_price) : undefined;
    const parsedMaxPrice = max_price ? Number(max_price) : undefined;

    // Check for NaN and set to undefined if found
    const finalMinPrice = isNaN(parsedMinPrice as number)
      ? undefined
      : parsedMinPrice;
    const finalMaxPrice = isNaN(parsedMaxPrice as number)
      ? undefined
      : parsedMaxPrice;

    return await this.servicesService.findAll({
      page: Number(page),
      limit: Number(limit),
      talent,
      category,
      genres,
      sound_type,
      min_price: finalMinPrice,
      max_price: finalMaxPrice,
      sort_by,
      seller_type,
      seller_availability,
      seller_speaks,
      delivery_time,
      search,
    });
  }

  // get all services metadata
  @Public()
  @Get('metadata')
  async getServicesMetadata() {
    return await this.servicesService.getServicesMetadata();
  }

  // gets all Rising Talent with pagination
  // use pipe to validate and parse the page and limit values
  @Public()
  @Get('rising-talents')
  async getRisingTalents(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return await this.servicesService.findAll({
      page: Number(page),
      limit: Number(limit),
      seller_type: 'rising_talent',
      sort_by: 'recommended',
    });
  }

  // gets all Top Rated with pagination
  @Public()
  @Get('top-rated')
  async getTopRated(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return await this.servicesService.findAll({
      page: Number(page),
      limit: Number(limit),
      seller_type: 'top_rated',
      sort_by: 'recommended',
    });
  }

  // you may looking for services section
  @Public()
  @Get('you-may-looking-for-services')
  async youMayLookingForServices(
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return await this.servicesService.youMayLookingForServices(limit);
  }

  @Public()
  @Get('seller-service/:id')
  async sellerAllService(
    @Param('id') id: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    const getSellerDetails = await this.servicesService.sellerAllService(
      id,
      page,
      limit,
    );
    return getSellerDetails;
  }

  @Public()
  @Get('seller-info/:id')
  async sellerInfoPublic(@Param('id') id: string) {
    const getSellerDetails = await this.userService.findUserInfo(id);
    return getSellerDetails;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('seller-info')
  async sellerInfo(@Req() req: Request) {
    const getSellerDetails = await this.userService.findUserInfo(
      req?.user?.userId,
    );
    return getSellerDetails;
  }

  @Public()
  @Get('seller-details/:id')
  async sellerDetails(@Param('id') id: string) {
    const getSellerDetails = await this.userService.findUserDetails(id);
    return getSellerDetails;
  }

  @Public()
  @Get('seller-reviews/:id')
  async sellerReview(@Param('id') id: string) {
    const getSellerReview = await this.userService.findUserReviews(id);
    return getSellerReview;
  }

  @Public()
  @Get('seller-skils/:id')
  async sellerSkils(@Param('id') id: string) {
    const getSellerSkils = await this.servicesService.getSellerSkils(id);
    return getSellerSkils;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('my-services')
  async myServices(@Req() req: Request) {
    try {
      return await this.servicesService.myServices(req?.user?.userId);
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch all service',
      };
    }
  }

  // my service with filtering
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch('update-status/:id')
  async updateServiceStatus(
    @Param('id') id: string,
    @Body() updateServiceStatusDto: UpdateServiceStatusDto,
    @Req() req: Request,
  ) {
    const userId = req?.user?.userId;
    const { status } = updateServiceStatusDto;
    return await this.servicesService.updateServiceStatus(
      id,
      userId,
      status,
    );
  }

  // Musician order history
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('order-history')
  async FindAllOrderDetails(
    @Req() req: any,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('status') status?: OrderStatus,
  ) {
    try {
      const id = req?.user?.userId;
      const pageNumber = Number(page) || 1;
      const limitNumber = Number(limit) || 10;

      const getAllOrderDetails = await this.userService.getAllOrderDetails(
        id,
        pageNumber,
        limitNumber,
        status,
      );
      return {
        success: true,
        message: 'Get all order details successfully',
        ...getAllOrderDetails,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all order details',
      };
    }
  }

  // Artist Order history
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('artist-order')
  async FindAllUserOrderDetails(
    @Req() req: Request,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('status') status?: OrderStatus,
  ) {
    try {
      const id = req.user.userId;
      console.log(id);
      const pageNumber = Number(page) || 1;
      const limitNumber = Number(limit) || 10;
      const getAllOrderDetails = await this.userService.findArtistAllOrders(
        id,
        pageNumber,
        limitNumber,
        status,
      );
      return {
        success: true,
        message: 'Get all order details successfully',
        ...getAllOrderDetails,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to get all order details',
      };
    }
  }

  // Daily earnings report by userId
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('daily-earnings')
  async getDailyEarnings(
    @Req() req: Request,
    @Query('days', new DefaultValuePipe(7), ParseIntPipe) days: number,
  ) {
    const userId = req.user.userId;
    return this.servicesService.getDailyCompletionReport(userId, days);
  }

  // user service total states by userId
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('my-services/states')
  async getAllServiceStats(@Req() req: Request) {
    const userId = req.user.userId;
    const allServiceStates =
      await this.servicesService.getAllServiceStats(userId);
    return allServiceStates;
  }

  // related services by tags
  // use pipe to validate and parse the tags and limit values

  @Public()
  @Get('related-services')
  async relatedServices(
    @Query(
      'tags',
      new DefaultValuePipe([]),
      new ParseArrayPipe({ items: String, separator: ',' }),
    )
    tags: string[],
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return await this.servicesService.getServicesByTags(tags, limit);
  }

  // @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: Request) {
    return await this.servicesService.findOne(id, req?.user?.userId);
  }

  // Adjust the import based on your appConfig location
  // @ApiBearerAuth()
  // @UseGuards(JwtAuthGuard)
  // @Patch(':id')
  // @UseInterceptors(
  //   FileFieldsInterceptor(
  //     [
  //       { name: 'thumbnails', maxCount: 5 },
  //       { name: 'audio_demos', maxCount: 5 },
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
  //         if (file.fieldname === 'thumbnails') {
  //           // Validate thumbnails file size (max 5MB)
  //           if (file.size > 5 * 1024 * 1024) {
  //             return cb(
  //               new Error('Thumbnails file size should not exceed 5MB'),
  //               false,
  //             );
  //           }

  //           // Validate that it's an image
  //           if (!file.mimetype.startsWith('image/')) {
  //             return cb(new Error('Thumbnails should be images'), false);
  //           }
  //         }

  //         if (file.fieldname === 'audio_demos') {
  //           // Validate audio_demos file size (max 20MB)
  //           if (file.size > 20 * 1024 * 1024) {
  //             return cb(
  //               new Error('Audio demos file size should not exceed 20MB'),
  //               false,
  //             );
  //           }

  //           // Validate that it's an audio file
  //           if (!file.mimetype.startsWith('audio/')) {
  //             return cb(new Error('Audio demos should be audio files'), false);
  //           }
  //         }
  //         cb(null, true); // Accept the file
  //       },
  //     },
  //   ),
  // )
  // async update(
  //   @Param('id') id: string,
  //   @Body() updateServiceDto: UpdateServiceDto,
  //   @UploadedFiles()
  //   files: {
  //     thumbnails?: Express.Multer.File[];
  //     audio_demos?: Express.Multer.File[];
  //   },
  //   @Req() req: Request,
  // ) {
  //   //const { thumbnails, audio_demos } = files;
  //   // console.log('Uploaded files:', files);
  //   const thumbnails = files?.thumbnails;
  //   const audio_demos = files?.audio_demos;

  //   // Validate the number of files
  //   // if (thumbnails && thumbnails.length > 5) {
  //   //   this.deleteFiles(thumbnails); // Remove files if limit exceeded
  //   //   throw new BadRequestException('Maximum 5 thumbnail files allowed');
  //   // }

  //   // if (audio_demos && audio_demos.length > 20) {
  //   //   this.deleteFiles(audio_demos); // Remove files if limit exceeded
  //   //   throw new BadRequestException('Maximum 20 audio files allowed');
  //   // }

  //   // Validate file types (image for thumbnails, audio for audio_demos)
  //   const validThumbnails = thumbnails?.filter((f) =>
  //     f.mimetype.startsWith('image/'),
  //   );
  //   const validAudioFiles = audio_demos?.filter((f) =>
  //     f.mimetype.startsWith('audio/'),
  //   );

  //   if (validThumbnails?.length !== thumbnails?.length) {
  //     this.deleteFiles(thumbnails); // Remove all invalid thumbnails
  //     throw new BadRequestException('All thumbnails must be image files');
  //   }

  //   if (validAudioFiles?.length !== audio_demos?.length) {
  //     this.deleteFiles(audio_demos); // Remove all invalid audio files
  //     throw new BadRequestException('All audio demos must be audio files');
  //   }

  //   // If the lengths of both arrays don't match, delete the files
  //   // if (thumbnails && audio_demos && thumbnails.length !== audio_demos.length) {
  //   //   this.deleteFiles(thumbnails); // Remove all invalid thumbnails
  //   //   this.deleteFiles(audio_demos); // Remove all invalid audio demos
  //   //   throw new BadRequestException(
  //   //     'Thumbnails and audio demos must have the same length',
  //   //   );
  //   // }

  //   if (validThumbnails) {
  //     updateServiceDto.thumbnails = validThumbnails?.map((f) => f.filename);
  //   }

  //   if (validAudioFiles) {
  //     updateServiceDto.audio_demos = validAudioFiles?.map((f) => f.filename);
  //   }

  //   // Proceed with the service update
  //   return await this.servicesService.update(
  //     id,
  //     updateServiceDto,
  //     req?.user?.userId,
  //   );
  // }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'thumbnails', maxCount: 5 },
        { name: 'audio_demos', maxCount: 5 },
      ],
      {
        storage: memoryStorage(),
        fileFilter: (req, file, cb) => {
          if (
            file.fieldname === 'thumbnails' &&
            !file.mimetype.startsWith('image/')
          ) {
            return cb(new Error('Thumbnails should be images'), false);
          }

          if (
            file.fieldname === 'audio_demos' &&
            !file.mimetype.startsWith('audio/')
          ) {
            return cb(new Error('Audio demos should be audio files'), false);
          }

          cb(null, true);
        },
      },
    ),
  )
  async update(
    @Param('id') id: string,
    @Body() updateServiceDto: UpdateServiceDto,
    @UploadedFiles()
    files: {
      thumbnails?: Express.Multer.File[];
      audio_demos?: Express.Multer.File[];
    },
    @Req() req: Request,
  ) {
    const thumbnails = files?.thumbnails || [];
    const audio_demos = files?.audio_demos || [];

    const validThumbnails = thumbnails.filter((f) =>
      f.mimetype.startsWith('image/'),
    );
    const validAudioFiles = audio_demos.filter((f) =>
      f.mimetype.startsWith('audio/'),
    );

    if (validThumbnails.length !== thumbnails.length) {
      throw new BadRequestException('All thumbnails must be image files');
    }

    if (validAudioFiles.length !== audio_demos.length) {
      throw new BadRequestException('All audio demos must be audio files');
    }

    if (validThumbnails.some((f) => f.size > 5 * 1024 * 1024)) {
      throw new BadRequestException(
        'Thumbnails file size should not exceed 5MB',
      );
    }

    if (validAudioFiles.some((f) => f.size > 20 * 1024 * 1024)) {
      throw new BadRequestException(
        'Audio demos file size should not exceed 20MB',
      );
    }

    const uploadedThumbKeys: string[] = [];
    const uploadedAudioKeys: string[] = [];
    const thumbnailNames: string[] = [];
    const audioNames: string[] = [];

    try {
      for (const file of validThumbnails) {
        const generatedFilename = `${Date.now()}-${Math.random().toString(16).slice(2)}${extname(file.originalname)}`;
        const key = `${appConfig().storageUrl.attachment}${generatedFilename}`;

        await SojebStorage.put(key, file.buffer);
        uploadedThumbKeys.push(key);
        thumbnailNames.push(generatedFilename);
      }

      for (const file of validAudioFiles) {
        const generatedFilename = `${Date.now()}-${Math.random().toString(16).slice(2)}${extname(file.originalname)}`;
        const key = `${appConfig().storageUrl.attachment}${generatedFilename}`;

        await SojebStorage.put(key, file.buffer);
        uploadedAudioKeys.push(key);
        audioNames.push(generatedFilename);
      }

      if (thumbnailNames.length) {
        updateServiceDto.thumbnails = thumbnailNames;
      }

      if (audioNames.length) {
        updateServiceDto.audio_demos = audioNames;
      }

      return await this.servicesService.update(
        id,
        updateServiceDto,
        req?.user?.userId,
      );
    } catch (error) {
      await Promise.all([
        ...uploadedThumbKeys.map((key) => SojebStorage.delete(key)),
        ...uploadedAudioKeys.map((key) => SojebStorage.delete(key)),
      ]);
      throw error;
    }
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: Request) {
    return await this.servicesService.remove(id, req?.user?.userId);
  }

  // Helper function to delete files from the system
  private deleteFiles(files: Express.Multer.File[]) {
    if (files) {
      files.forEach((file) => {
        // Delete file from the file system
        unlink(file.path, (err) => {
          if (err) {
            console.error('Error deleting file:', file.path);
          }
        });
      });
    }
  }
}
