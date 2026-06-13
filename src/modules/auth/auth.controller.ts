import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { diskStorage, memoryStorage } from 'multer';
import {
  FileFieldsInterceptor,
  FileInterceptor,
} from '@nestjs/platform-express';
import { AuthService } from './auth.service';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import appConfig from '../../config/app.config';
import { AuthGuard } from '@nestjs/passport';
import { ExperienceJsonDto } from './dto/experience.dto';
import { CertificateJsonDto } from './dto/certificate.dto';
import { UpsertPortfolioDto } from './dto/upsert-portfolio.dto';
import { CreatePortfolioDto } from './dto/create-portfolio.dto';
import { extname, join } from 'path';
import { ReplaceAllPortfoliosBodyDto } from './dto/replace-all-portfolios-body.dto';
import { existsSync, mkdirSync } from 'fs';
import { UpdatePortfolioDto } from './dto/update-portfolio';
import { UpdateCertificateDto } from './dto/update-certificate.dto';
import { UpdateExperienceJsonDto } from './dto/update-experience.dto';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { UnavailabilityDto } from './dto/unavailability.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) { }


  @Post('lock-login')
  async lockLogin(@Body() data: { email: string; password: string }) {
    return await this.authService.lockLogin(data)
  }


  @ApiOperation({ summary: 'Get user details' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@Req() req: Request) {
    try {
      const user_id = req.user.userId;

      const response = await this.authService.me(user_id);

      return response;
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch user details',
      };
    }
  }

  // check if email exists
  @ApiOperation({ summary: 'Check if email exists' })
  @Post('check-email')
  async checkEmail(@Body() data: { email: string }) {
    const email = data?.email;
    if (!email) {
      throw new HttpException('Email not provided', HttpStatus.UNAUTHORIZED);
    }
    return await this.authService.checkEmailExists(email);
  }

  // check if username exists
  @ApiOperation({ summary: 'Check if username exists' })
  @Post('check-username')
  async checkUsername(@Body() data: { username: string }) {
    const username = data?.username;
    if (!username) {
      throw new HttpException('Username not provided', HttpStatus.UNAUTHORIZED);
    }
    return await this.authService.checkUserNameExists(username);
  }

  @ApiOperation({ summary: 'Register a user' })
  @Post('register')
  async create(@Body() data: CreateUserDto) {
    try {
      // const name = data.name;
      // const first_name = data.first_name;
      // const last_name = data.last_name;
      const username = data.username;
      const email = data.email;
      const password = data.password;
      const type = 'user'; // data.type;

      // if (!name) {
      //   throw new HttpException('Name not provided', HttpStatus.UNAUTHORIZED);
      // }
      // if (!first_name) {
      //   throw new HttpException(
      //     'First name not provided',
      //     HttpStatus.UNAUTHORIZED,
      //   );
      // }
      // if (!last_name) {
      //   throw new HttpException(
      //     'Last name not provided',
      //     HttpStatus.UNAUTHORIZED,
      //   );
      // }

      if (!username) {
        throw new HttpException(
          'Username not provided',
          HttpStatus.UNAUTHORIZED,
        );
      }
      if (!email) {
        throw new HttpException('Email not provided', HttpStatus.UNAUTHORIZED);
      }
      if (!password) {
        throw new HttpException(
          'Password not provided',
          HttpStatus.UNAUTHORIZED,
        );
      }

      const response = await this.authService.register({
        // name: name,
        // first_name: first_name,
        // last_name: last_name,
        username: username,
        email: email,
        password: password,
        type: type,
      });

      return response;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // login user
  @ApiOperation({ summary: 'Login user' })
  @UseGuards(LocalAuthGuard)
  @Post('login')
  async login(@Req() req: Request, @Res() res: Response) {
    try {
      const user_id = req.user.id;
      const user_email = req.user.email;

      const response = await this.authService.login(
        {
          userId: user_id,
          email: user_email,
        },
        req,
      );

      // store to secure cookies
      // res.cookie('refresh_token', response.authorization.refresh_token, {
      //   httpOnly: true,
      //   secure: true,
      //   maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
      // });

      return res.json(response);
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @ApiOperation({ summary: 'Refresh token' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('refresh-token')
  async refreshToken(
    @Req() req: Request,
    @Body() body: { refresh_token: string },
  ) {
    try {
      const user_id = req.user.userId;

      const response = await this.authService.refreshToken(
        user_id,
        body.refresh_token,
      );

      return response;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@Req() req: Request) {
    try {
      const userId = req.user.userId;
      const response = await this.authService.revokeRefreshToken(userId);
      return response;
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('logout-current')
  async logoutCurrent(
    @Req() req: Request,
    @Body() body: { refresh_token: string },
  ) {
    return await this.authService.logoutCurrentDevice(
      req.user.userId,
      body?.refresh_token,
    );
  }

  @Post('logout-all')
  @UseGuards(JwtAuthGuard)
  async logoutAll(@Req() req: Request) {
    return await this.authService.logoutAllDevices(req.user.userId);
  }

  @Post('logout-device')
  @UseGuards(JwtAuthGuard)
  async logoutDevice(
    @Req() req: Request,
    @Body() body: { session_id: string },
  ) {
    return await this.authService.logoutDeviceById(
      req.user.userId,
      body.session_id,
    );
  }

  @Get('devices')
  @UseGuards(JwtAuthGuard)
  async devices(@Req() req: Request) {
    return await this.authService.getUserDevices(req.user.userId);
  }

  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleLogin(): Promise<any> {
    return HttpStatus.OK;
  }

  @Get('google/redirect')
  @UseGuards(GoogleAuthGuard)
  async googleLoginRedirect(@Req() req: Request, @Res() res: Response): Promise<any> {
    // return {
    //   statusCode: HttpStatus.OK,
    //   data: req.user,
    // };

    // 👇 If user cancelled Google login
    if (req.user?.cancelled) {
      return res.redirect(
        `${appConfig().app.client_app_url}`,
      );
    }

    const response = await this.authService.googleLogin(req.user?.email, req);
    console.log('Google login response:', response);
    if (response.success) {
      // if (response.type === 'musician') {
      //   return res.redirect(
      //     `${appConfig().app.musician_auth_url}?token=${response.authorization.access_token}&type=${response.type}`,
      //   );
      // }
      return res.redirect(
        `${appConfig().app.client_app_url}/google-auth/?token=${response.authorization.access_token}&type=${response.type}`,
      );
    }

    return res.redirect(
      `${appConfig().app.client_app_url}`,
    );
  }

  // update user
  @ApiOperation({ summary: 'Update user' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch('update')
  @UseInterceptors(
    FileInterceptor('image', {
      // storage: diskStorage({
      //   destination:
      //     appConfig().storageUrl.rootUrl + appConfig().storageUrl.avatar,
      //   filename: (req, file, cb) => {
      //     const randomName = Array(32)
      //       .fill(null)
      //       .map(() => Math.round(Math.random() * 16).toString(16))
      //       .join('');
      //     return cb(null, `${randomName}${file.originalname}`);
      //   },
      // }),
      storage: memoryStorage(),
    }),
  )
  async updateUser(
    @Req() req: Request,
    @Body() data: UpdateUserDto,
    @UploadedFile() image: Express.Multer.File,
  ) {
    try {
      if (data?.role == 'admin' || data?.role == 'superadmin') {
        throw new BadRequestException(
          'Cannot update role to admin or superadmin',
        );
      }
      const user_id = req.user.userId;
      const response = await this.authService.updateUser(user_id, data, image);
      return response;
    } catch (error) {
      return {
        success: false,
        message: 'Failed to update user',
      };
    }
  }

  // Get Musician about
  @ApiOperation({ summary: 'create a user experience' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('musician-about')
  async getMusicianAbout(@Req() req: Request) {
    const userId = req.user.userId;
    const musicianAbout = await this.authService.getMusicianAbout(userId);
    return musicianAbout;
  }

  // create a user experience
  @ApiOperation({ summary: 'create a user experience' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('create/experience')
  async creaAExperience(@Req() req: Request, @Body() dto: ExperienceJsonDto) {
    try {
      const userId = req.user.userId;
      const createExperience = await this.authService.addExperience(
        userId,
        dto,
      );
      return {
        success: true,
        message: 'Create experience successfully',
        data: createExperience,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to create a experience',
      };
    }
  }

  // update a user experience
  @ApiOperation({ summary: 'Update user experience' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch('update/experience/:id')
  async updateExperience(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateExperienceJsonDto,
  ) {
    try {
      const userId = req.user.userId;
      const updateExperience = await this.authService.updateExperience(
        userId,
        id,
        dto,
      );
      return {
        success: true,
        message: 'Update experience successfully',
        data: updateExperience,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to update a experience',
      };
    }
  }

  // delete a experience
  @ApiOperation({ summary: 'Remove a user experience' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete('remove/experience/:id')
  async removeAExperience(@Req() req: Request, @Param('id') id: string) {
    try {
      const userId = req.user.userId;
      const deleteAExperience = await this.authService.RemoveExperience(
        userId,
        id,
      );
      return {
        success: true,
        message: 'Delete a experiece successfully',
        data: deleteAExperience,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to delete a experience',
      };
    }
  }

  // Replace all experience
  @ApiOperation({ summary: 'create a user experience' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Put('replace/experiences')
  async replaceAllExperiences(
    @Req() req: Request,
    @Body() dtos: ExperienceJsonDto[],
  ) {
    try {
      const userId = req.user.userId;
      const replaceAllExperiences =
        await this.authService.replaceAllExperiences(userId, dtos);
      return {
        success: true,
        message: 'Experiences replaced successfully',
        data: replaceAllExperiences,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to replace all experiences',
      };
    }
  }

  //get all experience
  @ApiOperation({ summary: 'Get all user experience' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('experience')
  async getAllExperience(@Req() req: Request) {
    const userId = req.user.userId;
    const allExperience = await this.authService.getAllExperiences(userId);
    return allExperience;
  }

  //get a experience by experienceId
  @ApiOperation({ summary: 'Get a user Experience' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('experience/:id')
  async getAExperience(@Req() req: Request, @Param('id') id: string) {
    const userId = req.user.userId;
    const aExperience = await this.authService.getExperienceById(userId, id);
    return aExperience;
  }

  // Create a user Certificate
  @ApiOperation({ summary: 'create a user certificate' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('create/certificate')
  async createACertificate(
    @Req() req: Request,
    @Body() dto: CertificateJsonDto,
  ) {
    try {
      const userId = req.user.userId;
      const createACertificate = await this.authService.addCertificate(
        userId,
        dto,
      );
      return {
        success: true,
        message: 'Create a certificate successfully',
        data: createACertificate,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to create a certificate',
      };
    }
  }

  // update a user certificate
  @ApiOperation({ summary: 'Update user certificate' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch('update/certificate/:id')
  async updateACertificate(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateCertificateDto,
  ) {
    try {
      const userId = req.user.userId;
      const updateACertificate = await this.authService.updateCertificate(
        userId,
        id,
        dto,
      );
      return {
        success: true,
        message: 'Update a certificate successfully',
        data: updateACertificate,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to update a certificate',
      };
    }
  }

  // delete a certificate
  @ApiOperation({ summary: 'Remove a user certificate' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete('remove/certificate/:id')
  async removeACertificate(@Req() req: Request, @Param('id') id: string) {
    try {
      const userId = req.user.userId;
      const deleteACertificate = await this.authService.deleteCertificate(
        userId,
        id,
      );
      return {
        success: true,
        message: 'Delete a certificate successfully',
        data: deleteACertificate,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to delete a certificate',
      };
    }
  }

  // Replace all certificate
  @ApiOperation({ summary: 'Replace a user certificate' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Put('replace/certificates')
  async replaceAllCertificate(
    @Req() req: Request,
    @Body() dtos: CertificateJsonDto[],
  ) {
    try {
      const userId = req.user.userId;
      const replaceAllCertificate =
        await this.authService.replaceAllCertificates(userId, dtos);
      return {
        success: true,
        message: 'Certificate replaced successfully',
        data: replaceAllCertificate,
      };
    } catch (error) {
      return {
        success: false,
        message: 'failed to replace all certificate',
      };
    }
  }

  // get all certificate
  @ApiOperation({ summary: 'Get all user certificate' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('certificate')
  async getAllCertificate(@Req() req: Request) {
    const userId = req.user.userId;
    const aExperience = await this.authService.getAllCertificates(userId);
    return aExperience;
  }

  // get a certificate by certificateId
  @ApiOperation({ summary: 'Get a certificate by CertificateId' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('certificate/:id')
  async getACertificate(@Req() req: Request, @Param('id') id: string) {
    const userId = req.user.userId;
    const aExperience = await this.authService.getCertificateById(userId, id);
    return aExperience;
  }

  // Create a user Portfolio
  @Post('create/portfolio')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create a new portfolio item' })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'thumbnail', maxCount: 1 },
        { name: 'audio_demo', maxCount: 1 },
      ],
      {
        storage: diskStorage({
          destination:
            appConfig().storageUrl.rootUrl + appConfig().storageUrl.portfolio,

          filename: (req, file, cb) => {
            const randomName = Array(16)
              .fill(null)
              .map(() => Math.round(Math.random() * 16).toString(16))
              .join('');
            cb(null, `${randomName}${extname(file.originalname)}`);
          },
        }),
        fileFilter: (req, file, cb) => {
          if (file.fieldname === 'thumbnail') {
            if (file.size > 5 * 1024 * 1024) {
              return cb(
                new BadRequestException(
                  'Thumbnail file size should not exceed 5MB',
                ),
                false,
              );
            }
            if (!file.mimetype.startsWith('image/')) {
              return cb(
                new BadRequestException('Thumbnail must be an image'),
                false,
              );
            }
          }
          if (file.fieldname === 'audio_demo') {
            if (file.size > 20 * 1024 * 1024) {
              return cb(
                new BadRequestException(
                  'Audio demo file size should not exceed 20MB',
                ),
                false,
              );
            }
            if (!file.mimetype.startsWith('audio/')) {
              return cb(
                new BadRequestException('Audio demo must be an audio file'),
                false,
              );
            }
          }
          cb(null, true);
        },
      },
    ),
  )
  async createAPortfolio(
    @Req() req: Request,
    @Body() dto: CreatePortfolioDto,
    @UploadedFiles()
    files: {
      thumbnail?: Express.Multer.File[];
      audio_demo?: Express.Multer.File[];
    },
  ) {
    try {
      const userId = req.user.userId;

      const portfolioData: PortfolioCreationData = {
        user_id: userId,
        title: dto.title,
        description: dto.description,
        thumbnail: files.thumbnail?.[0]?.filename,
        audio_demo: files.audio_demo?.[0]?.filename,
        tags: [],
      };

      if (dto.tags && typeof dto.tags === 'string') {
        portfolioData.tags = dto.tags.split(',').map((tag) => tag.trim());
      }

      const createdPortfolio =
        await this.authService.createPortfolio(portfolioData);

      return {
        success: true,
        message: 'Portfolio created successfully',
        data: createdPortfolio,
      };
    } catch (error) {
      console.error('Error creating portfolio:', error);
      return {
        success: false,
        message: 'Failed to create portfolio',
      };
    }
  }

  // update a user portfolio
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch('update/portfolio/:id')
  @ApiOperation({ summary: 'Update a specific portfolio item' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'thumbnail', maxCount: 1 },
        { name: 'audio_demo', maxCount: 1 },
      ],
      {
        storage: diskStorage({
          destination:
            appConfig().storageUrl.rootUrl + appConfig().storageUrl.portfolio,
          filename: (req, file, cb) => {
            const randomName = Array(16)
              .fill(null)
              .map(() => Math.round(Math.random() * 16).toString(16))
              .join('');
            cb(null, `${randomName}${extname(file.originalname)}`);
          },
        }),
        fileFilter: (req, file, cb) => {
          if (file.fieldname === 'thumbnail') {
            if (file.size > 5 * 1024 * 1024) {
              // 5MB
              return cb(
                new BadRequestException(
                  'Thumbnail file size should not exceed 5MB',
                ),
                false,
              );
            }
            if (!file.mimetype.startsWith('image/')) {
              return cb(
                new BadRequestException('Thumbnail must be an image'),
                false,
              );
            }
          }
          if (file.fieldname === 'audio_demo') {
            if (file.size > 20 * 1024 * 1024) {
              // 20MB
              return cb(
                new BadRequestException(
                  'Audio demo file size should not exceed 20MB',
                ),
                false,
              );
            }
            if (!file.mimetype.startsWith('audio/')) {
              return cb(
                new BadRequestException('Audio demo must be an audio file'),
                false,
              );
            }
          }
          cb(null, true);
        },
      },
    ),
  )
  async updateAPortfolio(
    @Req() req: Request,
    @Param('id') portfolioId: string,
    @Body() dto: UpdatePortfolioDto,
    @UploadedFiles()
    files: {
      thumbnail?: Express.Multer.File[];
      audio_demo?: Express.Multer.File[];
    },
  ) {
    try {
      const userId = req.user.userId;

      const updateData: any = { ...dto };

      if (files.thumbnail?.[0]) {
        updateData.thumbnail = files.thumbnail[0].filename;
      }

      if (files.audio_demo?.[0]) {
        updateData.audio_demo = files.audio_demo[0].filename;
      }

      if (dto.tags && typeof dto.tags === 'string') {
        updateData.tags = dto.tags.split(',').map((tag) => tag.trim());
      }

      const updateAPortfolio = await this.authService.updateAPortfolio(
        userId,
        portfolioId,
        updateData,
      );

      return {
        success: true,
        message: 'Portfolio updated successfully',
        data: updateAPortfolio,
      };
    } catch (error) {
      console.error('Failed to update portfolio:', error);
      return {
        success: false,
        message: 'Failed to update portfolio',
        error: error.message,
      };
    }
  }

  // delete a portfolio
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete('delete/portfolio/:id')
  @ApiOperation({ summary: 'Delete a specific portfolio item' })
  async deleteAPortfolio(
    @Req() req: Request,
    @Param('id') portfolioId: string,
  ) {
    try {
      const userId = req.user.userId;
      await this.authService.deleteAPortfolio(userId, portfolioId);

      return {
        success: true,
        message: 'Portfolio deleted successfully',
      };
    } catch (error) {
      console.error('Failed to delete portfolio:', error);
      return {
        success: false,
        message: 'Failed to delete portfolio',
        error: error.message,
      };
    }
  }

  // Replace all portfolio
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Put('replace/portfolios')
  @ApiOperation({
    summary: 'Replace all portfolios with data and file uploads',
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'thumbnail', maxCount: 1 },
        { name: 'audio_demo', maxCount: 1 },
      ],
      {
        storage: diskStorage({
          destination: (req, file, cb) => {
            const rootPath = appConfig().storageUrl.rootUrl;
            const folderName = appConfig().storageUrl.portfolio;

            const uploadPath = join(rootPath, folderName);

            if (!existsSync(uploadPath)) {
              mkdirSync(uploadPath, { recursive: true });
            }

            cb(null, uploadPath);
          },
          filename: (req, file, cb) => {
            const randomName = Array(16)
              .fill(null)
              .map(() => Math.round(Math.random() * 16).toString(16))
              .join('');
            cb(null, `${randomName}${extname(file.originalname)}`);
          },
        }),
        fileFilter: (req, file, cb) => {
          if (file.fieldname === 'thumbnails') {
            if (file.size > 5 * 1024 * 1024)
              return cb(
                new BadRequestException('Thumbnail file size exceeds 5MB'),
                false,
              );
            if (!file.mimetype.startsWith('image/'))
              return cb(
                new BadRequestException('Thumbnail must be an image'),
                false,
              );
          }
          if (file.fieldname === 'audio_demos') {
            if (file.size > 20 * 1024 * 1024)
              return cb(
                new BadRequestException('Audio demo file size exceeds 20MB'),
                false,
              );
            if (!file.mimetype.startsWith('audio/'))
              return cb(
                new BadRequestException('Audio demo must be an audio file'),
                false,
              );
          }
          cb(null, true);
        },
      },
    ),
  )
  async replaceAll(
    @Req() req: Request,
    @Body() body: ReplaceAllPortfoliosBodyDto,
    @UploadedFiles()
    files: {
      thumbnails?: Express.Multer.File[];
      audio_demos?: Express.Multer.File[];
    },
  ) {
    try {
      const userId = req.user.userId;
      const dtos: UpsertPortfolioDto[] = JSON.parse(body.portfolios);

      const thumbnailMap = new Map(
        files.thumbnails?.map((file, index) => [
          `new_thumbnail_${index}`,
          file.filename,
        ]),
      );
      const audioDemoMap = new Map(
        files.audio_demos?.map((file, index) => [
          `new_audio_${index}`,
          file.filename,
        ]),
      );

      const mappedDtos = dtos.map((dto) => {
        if (dto.thumbnail && thumbnailMap.has(dto.thumbnail)) {
          dto.thumbnail = thumbnailMap.get(dto.thumbnail);
        }
        if (dto.audio_demo && audioDemoMap.has(dto.audio_demo)) {
          dto.audio_demo = audioDemoMap.get(dto.audio_demo);
        }
        return dto;
      });

      const updatedPortfolios = await this.authService.replaceAllPortfolios(
        userId,
        mappedDtos,
      );

      return {
        success: true,
        message: 'Portfolios replaced successfully',
        data: updatedPortfolios,
      };
    } catch (error) {
      console.error('Failed to replace portfolios:', error);
      return {
        success: false,
        message: 'Failed to replace portfolios',
        error: error.message,
      };
    }
  }

  // Get all portfolio
  @ApiOperation({ summary: 'Get all user portfolio' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('portfolio')
  async getAllPortfolio(@Req() req: Request) {
    const userId = req.user.userId;
    const allPortfolio = await this.authService.getAllPortfolios(userId);
    return allPortfolio;
  }

  //get a experience by experienceId
  @ApiOperation({ summary: 'Get a user Portfolio' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('portfolio/:id')
  async getAPortfolio(@Req() req: Request, @Param('id') id: string) {
    const userId = req.user.userId;
    const getAPortfolio = await this.authService.getPortfolioById(userId, id);
    return getAPortfolio;
  }

  // --------------change password---------
  @ApiOperation({ summary: 'Forgot password' })
  @Post('forgot-password')
  async forgotPassword(@Body() data: { email: string }) {
    try {
      const email = data.email;
      if (!email) {
        throw new HttpException('Email not provided', HttpStatus.UNAUTHORIZED);
      }
      return await this.authService.forgotPassword(email);
    } catch (error) {
      return {
        success: false,
        message: 'Something went wrong',
      };
    }
  }

  // verify email to verify the email
  @ApiOperation({ summary: 'Verify email' })
  @Post('verify-email')
  async verifyEmail(@Body() data: VerifyEmailDto, @Req() req: Request) {
    try {
      const email = data.email;
      const token = data.token;
      if (!email) {
        throw new HttpException('Email not provided', HttpStatus.UNAUTHORIZED);
      }
      if (!token) {
        throw new HttpException('Token not provided', HttpStatus.UNAUTHORIZED);
      }
      return await this.authService.verifyEmail({
        email: email,
        token: token,
        req: req,
      });
    } catch (error) {
      return {
        success: false,
        message: 'Failed to verify email',
      };
    }
  }

  // resend verification email to verify the email
  @ApiOperation({ summary: 'Resend verification email' })
  @Post('resend-verification-email')
  async resendVerificationEmail(@Body() data: { email: string }) {
    try {
      const email = data.email;
      if (!email) {
        throw new HttpException('Email not provided', HttpStatus.UNAUTHORIZED);
      }
      return await this.authService.resendVerificationEmail(email);
    } catch (error) {
      return {
        success: false,
        message: 'Failed to resend verification email',
      };
    }
  }

  // reset password if user forget the password
  @ApiOperation({ summary: 'Reset password' })
  @Post('reset-password')
  async resetPassword(
    @Body() data: { email: string; token: string; password: string },
  ) {
    try {
      const email = data.email;
      const token = data.token;
      const password = data.password;
      if (!email) {
        throw new HttpException('Email not provided', HttpStatus.UNAUTHORIZED);
      }
      if (!token) {
        throw new HttpException('Token not provided', HttpStatus.UNAUTHORIZED);
      }
      if (!password) {
        throw new HttpException(
          'Password not provided',
          HttpStatus.UNAUTHORIZED,
        );
      }
      return await this.authService.resetPassword({
        email: email,
        token: token,
        password: password,
      });
    } catch (error) {
      return {
        success: false,
        message: 'Something went wrong',
      };
    }
  }

  // change password if user want to change the password
  @ApiOperation({ summary: 'Change password' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  async changePassword(
    @Req() req: Request,
    @Body() data: { email: string; old_password: string; new_password: string },
  ) {
    try {
      // const email = data.email;
      const user_id = req.user.userId;

      const oldPassword = data.old_password;
      const newPassword = data.new_password;
      // if (!email) {
      //   throw new HttpException('Email not provided', HttpStatus.UNAUTHORIZED);
      // }
      if (!oldPassword) {
        throw new HttpException(
          'Old password not provided',
          HttpStatus.UNAUTHORIZED,
        );
      }
      if (!newPassword) {
        throw new HttpException(
          'New password not provided',
          HttpStatus.UNAUTHORIZED,
        );
      }
      return await this.authService.changePassword({
        // email: email,
        user_id: user_id,
        oldPassword: oldPassword,
        newPassword: newPassword,
      });
    } catch (error) {
      return {
        success: false,
        message: 'Failed to change password',
      };
    }
  }

  // --------------end change password---------

  // -------change email address------
  @ApiOperation({ summary: 'request email change' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('request-email-change')
  async requestEmailChange(
    @Req() req: Request,
    @Body() data: { email: string },
  ) {
    try {
      const user_id = req.user.userId;
      const email = data.email;
      if (!email) {
        throw new HttpException('Email not provided', HttpStatus.UNAUTHORIZED);
      }
      return await this.authService.requestEmailChange(user_id, email);
    } catch (error) {
      return {
        success: false,
        message: 'Something went wrong',
      };
    }
  }

  @ApiOperation({ summary: 'Change email address' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('change-email')
  async changeEmail(
    @Req() req: Request,
    @Body() data: { email: string; token: string },
  ) {
    try {
      const user_id = req.user.userId;
      const email = data.email;

      const token = data.token;
      if (!email) {
        throw new HttpException('Email not provided', HttpStatus.UNAUTHORIZED);
      }
      if (!token) {
        throw new HttpException('Token not provided', HttpStatus.UNAUTHORIZED);
      }
      return await this.authService.changeEmail({
        user_id: user_id,
        new_email: email,
        token: token,
      });
    } catch (error) {
      return {
        success: false,
        message: 'Something went wrong',
      };
    }
  }
  // -------end change email address------

  // --------- 2FA ---------
  @ApiOperation({ summary: 'Generate 2FA secret' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('generate-2fa-secret')
  async generate2FASecret(@Req() req: Request) {
    try {
      const user_id = req.user.userId;
      return await this.authService.generate2FASecret(user_id);
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @ApiOperation({ summary: 'Verify 2FA' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('verify-2fa')
  async verify2FA(@Req() req: Request, @Body() data: { token: string }) {
    try {
      const user_id = req.user.userId;
      const token = data.token;
      return await this.authService.verify2FA(user_id, token);
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @ApiOperation({ summary: 'Enable 2FA' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('enable-2fa')
  async enable2FA(@Req() req: Request) {
    try {
      const user_id = req.user.userId;
      return await this.authService.enable2FA(user_id);
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @ApiOperation({ summary: 'Disable 2FA' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('disable-2fa')
  async disable2FA(@Req() req: Request) {
    try {
      const user_id = req.user.userId;
      return await this.authService.disable2FA(user_id);
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
  // --------- end 2FA ---------

  // --------- set unavailability ---------
  @ApiOperation({ summary: 'Set unavailability' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('set-unavailability')
  async setUnavailability(@Req() req: Request, @Body() data: UnavailabilityDto) {
      return await this.authService.setUnavailability(req?.user?.userId, data);
  }

  // --------- get unavailability ---------
  @ApiOperation({ summary: 'Get unavailability' })
  @ApiBearerAuth()
  @Get('get-unavailability/:userId')
  async getUnavailability(@Param('userId') userId: string) {
    return await this.authService.getUnavailability(userId);
  }
  // --------- end get unavailability ---------

 @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete('account')
  async deleteMyAccount(
    @Req() req: Request,
    @Body() body: DeleteAccountDto,
  ) {
    return await this.authService.deleteMyAccount(req.user.userId, body);
  }
}
