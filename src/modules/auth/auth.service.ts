// external imports
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { UAParser } from 'ua-parser-js';
//internal imports
import appConfig from '../../config/app.config';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRepository } from '../../common/repository/user/user.repository';
import { MailService } from '../../mail/mail.service';
import { UcodeRepository } from '../../common/repository/ucode/ucode.repository';
import { UpdateUserDto } from './dto/update-user.dto';
import { SojebStorage } from '../../common/lib/Disk/SojebStorage';
import { DateHelper } from '../../common/helper/date.helper';
import { StripePayment } from '../../common/lib/Payment/stripe/StripePayment';
import { StringHelper } from '../../common/helper/string.helper';
import { Request } from 'express';
import { ExperienceJsonDto } from './dto/experience.dto';
import { v4 as uuidv4 } from 'uuid';
import { CertificateJsonDto } from './dto/certificate.dto';
import { CreatePortfolioDto } from './dto/create-portfolio.dto';
import { UpsertPortfolioDto } from './dto/upsert-portfolio.dto';
import { MemberStatus, Portfolio, ServiceStatus } from '@prisma/client';
import { UpdateCertificateDto } from './dto/update-certificate.dto';
import { UpdateExperienceJsonDto } from './dto/update-experience.dto';
import { UnavailabilityDto } from './dto/unavailability.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
    private mailService: MailService,
    @InjectRedis() private readonly redis: Redis,
  ) { }

  // website lock login
  async lockLogin({ email, password }: { email: string; password: string }) {
    const _password = process.env.LOCK_LOGIN_PASSWORD;
    const _email = process.env.LOCK_LOGIN_EMAIL;
    if (email !== _email || password !== _password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = { email: email, sub: 'lock-login' };
    const accessToken = this.jwtService.sign(payload, { expiresIn: '1d' });

    return {
      success: true,
      message: 'Login successful',
      data: {
        access_token: accessToken,
      },
    };
  }

  async me(userId: string) {
    try {
      const user = await this.prisma.user.findFirst({
        where: {
          id: userId,
        },
        select: {
          id: true,
          name: true,
          email: true,
          username: true,
          avatar: true,
          title: true,
          address: true,
          phone_number: true,
          type: true,
          gender: true,
          date_of_birth: true,
          online_status: true,
          country: true,
          created_at: true,
          experiences: true,
          // notifications
          order_push: true,
          order_email: true,
          message_push: true,
          message_email: true,
          earning_push: true,
          earning_email: true,
          promo_push: true,
          skils: true,
          promo_email: true,
          language: true,
          instrument: true,

          // sales
          order_completed: true,
          average_rating: true,
          total_earnings: true,
          total_reviews: true,

          // unavailability
          unavailability: {
            select: {
              id: true,
              unavailable_from: true,
              unavailable_to: true,
              reason: true,
            },
          },
          onboarding_completed: true,
          stripe_account_id: true,
          deleted_at: true,
          member_status: true,
        },
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found',
        };
      }

      this.assertUserIsAccessible(user);

      delete user.member_status;

      if (user.avatar) {
        user['avatar_url'] = SojebStorage.url(
          appConfig().storageUrl.avatar + user.avatar,
        );
      }

      // console.log("user => ", user.email, user.stripe_account_id, user.onboarding_completed)

      // need to check onboarding completed or not if not then check by calling stripe inside try
      if (!user.onboarding_completed && user.stripe_account_id) {
        const oboarding = await StripePayment.isOnBoardingCompleted(user.stripe_account_id)
        if (oboarding) {
          await this.prisma.user.update({
            where: { id: user.id },
            data: {
              onboarding_completed: true,
            }
          })

          user.onboarding_completed = oboarding
        }
      }

      delete user.stripe_account_id

      if (user) {
        return {
          success: true,
          data: user,
        };
      } else {
        return {
          success: false,
          message: 'User not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async updateUser(
    userId: string,
    updateUserDto: UpdateUserDto,
    image?: Express.Multer.File,
  ) {
    try {
      const data: any = {};
      // if (updateUserDto.name) {
      //   data.name = updateUserDto.name;
      // }
      // if (updateUserDto.first_name) {
      //   data.first_name = updateUserDto.first_name;
      // }
      // if (updateUserDto.last_name) {
      //   data.last_name = updateUserDto.last_name;
      // }
      if (updateUserDto.username) {
        const exist = await this.prisma.user.findUnique({
          where: { username: updateUserDto.username },
        });

        if (exist) {
          throw new BadRequestException('Username already taken');
        }
        data.username = updateUserDto.username;
      }

      if (updateUserDto.title) {
        data.title = updateUserDto.title;
      }
      if (updateUserDto.about) {
        data.about = updateUserDto.about;
      }

      if (updateUserDto.skils) {
        data.skils = updateUserDto.skils;
      }

      if (updateUserDto.experience) {
        data.experience = updateUserDto.experience;
      }

      if (updateUserDto.type) {
        data.type = updateUserDto.type;
      }

      if (updateUserDto.instrument) {
        data.instrument = updateUserDto.instrument;
      }

      if (updateUserDto.language) {
        data.language = updateUserDto.language;
      }

      if (updateUserDto.online_status) {
        data.online_status = updateUserDto.online_status;
      }
      if (updateUserDto.phone_number) {
        data.phone_number = updateUserDto.phone_number;
      }
      if (updateUserDto.country) {
        data.country = updateUserDto.country;
      }
      if (updateUserDto.state) {
        data.state = updateUserDto.state;
      }
      if (updateUserDto.local_government) {
        data.local_government = updateUserDto.local_government;
      }
      if (updateUserDto.city) {
        data.city = updateUserDto.city;
      }
      if (updateUserDto.zip_code) {
        data.zip_code = updateUserDto.zip_code;
      }
      if (updateUserDto.address) {
        data.address = updateUserDto.address;
      }
      if (updateUserDto.gender) {
        data.gender = updateUserDto.gender;
      }
      if (updateUserDto.date_of_birth) {
        data.date_of_birth = DateHelper.format(updateUserDto.date_of_birth);
      }

      if (updateUserDto.order_email !== undefined) {
        data.order_email = updateUserDto.order_email;
      }

      if (updateUserDto.order_push !== undefined) {
        data.order_push = updateUserDto.order_push;
      }

      if (updateUserDto.message_email !== undefined) {
        data.message_email = updateUserDto.message_email;
      }

      if (updateUserDto.message_push !== undefined) {
        data.message_push = updateUserDto.message_push;
      }

      if (updateUserDto.earning_email !== undefined) {
        data.earning_email = updateUserDto.earning_email;
      }

      if (updateUserDto.earning_push !== undefined) {
        data.earning_push = updateUserDto.earning_push;
      }

      if (updateUserDto.promo_email !== undefined) {
        data.promo_email = updateUserDto.promo_email;
      }

      if (updateUserDto.promo_push !== undefined) {
        data.promo_push = updateUserDto.promo_push;
      }

      if (image) {
        // delete old image from storage
        const oldImage = await this.prisma.user.findFirst({
          where: { id: userId },
          select: { avatar: true },
        });
        if (oldImage.avatar) {
          await SojebStorage.delete(
            appConfig().storageUrl.avatar + oldImage.avatar,
          );
        }

        // upload file
        const fileName = `${StringHelper.randomString()}${image.originalname}`;
        await SojebStorage.put(
          appConfig().storageUrl.avatar + fileName,
          image.buffer,
        );

        data.avatar = fileName;
      }
      const user = await UserRepository.getUserDetails(userId);
      if (user) {
        await this.prisma.user.update({
          where: { id: userId },
          data: {
            ...data,
          },
        });

        return {
          success: true,
          message: 'User updated successfully',
        };
      } else {
        return {
          success: false,
          message: 'User not found',
        };
      }
    } catch (error) {
      console.log(error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async validateUser(
    email: string,
    pass: string,
    token?: string,
  ): Promise<any> {
    const _password = pass;
    const user = await this.prisma.user.findFirst({
      where: {
        email: email,
      },
    });

    if (user) {
      const _isValidPassword = await UserRepository.validatePassword({
        email: email,
        password: _password,
      });
      if (_isValidPassword) {
        const { password, ...result } = user;
        if (user.is_two_factor_enabled) {
          if (token) {
            const isValid = await UserRepository.verify2FA(user.id, token);
            if (!isValid) {
              throw new UnauthorizedException('Invalid token');
              // return {
              //   success: false,
              //   message: 'Invalid token',
              // };
            }
          } else {
            throw new UnauthorizedException('Token is required');
            // return {
            //   success: false,
            //   message: 'Token is required',
            // };
          }
        }
        return result;
      } else {
        throw new UnauthorizedException('Password not matched');
        // return {
        //   success: false,
        //   message: 'Password not matched',
        // };
      }
    } else {
      throw new UnauthorizedException('Email not found');
      // return {
      //   success: false,
      //   message: 'Email not found',
      // };
    }
  }

  async login({ email, userId }, req: Request) {
    try {
      const user = await UserRepository.getUserDetails(userId);

      if (!user.email_verified_at) {
        try {
          const token = await UcodeRepository.createToken({
            userId: user.id,
            isOtp: true,
          });

          // Send verification email with token
          await this.mailService.sendVerificationLink({
            email,
            name: user.username,
            token: token,
            type: user.type,
          });

          return {
            success: true,
            message: 'We have sent a verification link to your email',
          };
        } catch (error) {
          return {
            success: false,
            message:
              'An internal error occurred while sending the verification email.',
          };
        }
      }

      const payload = { email: email, sub: userId };

      const accessToken = this.jwtService.sign(payload, { expiresIn: '30d' });
      const refreshToken = this.jwtService.sign(payload, { expiresIn: '30d' });

      // store refreshToken
      await this.redis.set(
        `refresh_token:${user.id}`,
        refreshToken,
        'EX',
        60 * 60 * 24 * 7, // 7 days in seconds
      );

      // Get device info from user-agent
      const ua = UAParser(req.headers['user-agent']);
      const deviceInfo = `${ua.browser.name} on ${ua.os.name}`;
      const sessionExist = await this.prisma.session.findFirst({
        where: {
          user_id: userId,
          device: deviceInfo,
          ip: req.ip,
          user_agent: req.headers['user-agent'],
        },
      });

      if (sessionExist) {
        // update session
        await this.prisma.session.update({
          where: { id: sessionExist.id },
          data: {
            access_token: accessToken,
          },
        });
      } else {
        // Save session
        await this.prisma.session.create({
          data: {
            user_id: userId,
            device: deviceInfo,
            ip: req.ip,
            access_token: accessToken,
            user_agent: req.headers['user-agent'],
          },
        });
      }

      return {
        success: true,
        message: 'Logged in successfully',
        authorization: {
          type: 'bearer',
          access_token: accessToken,
          refresh_token: refreshToken,
        },
        type: user.type,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message: errorMessage,
      };
    }
  }

  async refreshToken(user_id: string, refreshToken: string) {
    try {
      const storedToken = await this.redis.get(`refresh_token:${user_id}`);

      if (!storedToken || storedToken != refreshToken) {
        return {
          success: false,
          message: 'Refresh token is required',
        };
      }

      if (!user_id) {
        return {
          success: false,
          message: 'User not found',
        };
      }

      const userDetails = await UserRepository.getUserDetails(user_id);
      if (!userDetails) {
        return {
          success: false,
          message: 'User not found',
        };
      }

      const payload = { email: userDetails.email, sub: userDetails.id };
      const accessToken = this.jwtService.sign(payload, { expiresIn: '1h' });

      return {
        success: true,
        authorization: {
          type: 'bearer',
          access_token: accessToken,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async revokeRefreshToken(user_id: string) {
    try {
      const storedToken = await this.redis.get(`refresh_token:${user_id}`);
      if (!storedToken) {
        return {
          success: false,
          message: 'Refresh token not found',
        };
      }

      await this.redis.del(`refresh_token:${user_id}`);

      return {
        success: true,
        message: 'Refresh token revoked successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // check email exists
  async checkEmailExists(email: string) {
    try {
      const user = await UserRepository.exist({
        field: 'email',
        value: email,
      });
      if (user) {
        return {
          success: true,
          message: 'Email exists',
          exists: true,
        };
      }
      return {
        success: true,
        message: 'Email does not exist',
        exists: false,
      };
    } catch (error) {
      throw new InternalServerErrorException('Something went wrong');
    }
  }

  // check user name exists
  async checkUserNameExists(username: string) {
    try {
      const user = await UserRepository.exist({
        field: 'username',
        value: username,
      });
      if (user) {
        return {
          success: true,
          message: 'Username exists',
          exists: true,
        };
      } else {
        return {
          success: true,
          message: 'Username does not exist',
          exists: false,
        };
      }
    } catch (error) {
      throw new InternalServerErrorException('Something went wrong');
    }
  }

  async register({
    // name,
    // first_name,
    // last_name,
    username,
    email,
    password,
    type,
  }: {
    // name: string;
    // first_name: string;
    // last_name: string;
    username: string;
    email: string;
    password: string;
    type?: string;
  }) {
    try {
      // Check if email already exist
      const userEmailExist = await UserRepository.exist({
        field: 'email',
        value: String(email),
      });

      if (userEmailExist) {
        return {
          statusCode: 401,
          message: 'Email already exist',
        };
      }

      const usernameExist = await UserRepository.exist({
        field: 'username',
        value: String(username),
      });

      if (usernameExist) {
        return {
          statusCode: 401,
          message: 'Username already exist',
        };
      }

      const user = await UserRepository.createUser({
        // name: name,
        // first_name: first_name,
        // last_name: last_name,
        username: username,
        email: email,
        password: password,
        type: type,
      });

      if (user == null && user.success == false) {
        return {
          success: false,
          message: 'Failed to create account',
        };
      }

      // create stripe customer account
      const stripeCustomer = await StripePayment.createCustomer({
        user_id: user.data.id,
        email: email,
        name: username,
      });

      if (stripeCustomer) {
        await this.prisma.user.update({
          where: {
            id: user.data.id,
          },
          data: {
            billing_id: stripeCustomer.id,
          },
        });
      }
      // Creating walet
      await this.prisma.wallet.create({
        data: {
          user_id: user.data.id,
          currency: 'usd',
        },
      });

      // ----------------------------------------------------
      // create otp code
      const token = await UcodeRepository.createToken({
        userId: user.data.id,
        isOtp: true,
      });

      // send otp code to email
      await this.mailService.sendOtpCodeToEmail({
        email: email,
        name: username,
        otp: token,
      });

      return {
        success: true,
        message: 'We have sent an OTP code to your email',
      };

      // ----------------------------------------------------

      // Generate verification token
      // const token = await UcodeRepository.createVerificationToken({
      //   userId: user.data.id,
      //   email: email,
      // });

      // // Send verification email with token
      // await this.mailService.sendVerificationLink({
      //   email,
      //   name: email,
      //   token: token.token,
      //   type: type,
      // });

      // return {
      //   success: true,
      //   message: 'We have sent a verification link to your email',
      // };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async forgotPassword(email) {
    try {
      const user = await UserRepository.exist({
        field: 'email',
        value: email,
      });

      if (user) {
        const token = await UcodeRepository.createToken({
          userId: user.id,
          isOtp: true,
        });

        await this.mailService.sendOtpCodeToEmail({
          email: email,
          name: user.name,
          otp: token,
        });

        return {
          success: true,
          message: 'We have sent an OTP code to your email',
        };
      } else {
        return {
          success: false,
          message: 'Email not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async resetPassword({ email, token, password }) {
    try {
      const user = await UserRepository.exist({
        field: 'email',
        value: email,
      });

      if (user) {
        const existToken = await UcodeRepository.validateToken({
          email: email,
          token: token,
        });

        if (existToken) {
          await UserRepository.changePassword({
            email: email,
            password: password,
          });

          // delete otp code
          await UcodeRepository.deleteToken({
            email: email,
            token: token,
          });

          return {
            success: true,
            message: 'Password updated successfully',
          };
        } else {
          return {
            success: false,
            message: 'Invalid token',
          };
        }
      } else {
        return {
          success: false,
          message: 'Email not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async verifyEmail({
    email,
    token,
    req,
  }: {
    email: string;
    token: string;
    req: Request;
  }) {
    try {
      const user = await UserRepository.exist({
        field: 'email',
        value: email,
      });

      if (user) {
        const existToken = await UcodeRepository.validateToken({
          email: email,
          token: token,
        });

        if (existToken) {
          await this.prisma.user.update({
            where: {
              id: user.id,
            },
            data: {
              email_verified_at: new Date(Date.now()),
            },
          });

          // delete otp code
          await UcodeRepository.deleteToken({
            email: email,
            token: token,
          });

          // auto login after email verification
          return await this.login({ email: user.email, userId: user.id }, req);

          // return {
          //   success: true,
          //   message: 'Email verified successfully',
          // };
        } else {
          return {
            success: false,
            message: 'Invalid token',
          };
        }
      } else {
        return {
          success: false,
          message: 'Email not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async resendVerificationEmail(email: string) {
    try {
      const user = await UserRepository.getUserByEmail(email);

      if (user) {
        // create otp code
        const token = await UcodeRepository.createToken({
          userId: user.id,
          isOtp: true,
        });

        // send otp code to email
        await this.mailService.sendOtpCodeToEmail({
          email: email,
          name: user.name,
          otp: token,
        });

        return {
          success: true,
          message: 'We have sent a otp code to your email',
        };
      } else {
        return {
          success: false,
          message: 'Email not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async changePassword({ user_id, oldPassword, newPassword }) {
    try {
      const user = await UserRepository.getUserDetails(user_id);

      if (user) {
        const _isValidPassword = await UserRepository.validatePassword({
          email: user.email,
          password: oldPassword,
        });
        if (_isValidPassword) {
          await UserRepository.changePassword({
            email: user.email,
            password: newPassword,
          });

          return {
            success: true,
            message: 'Password updated successfully',
          };
        } else {
          return {
            success: false,
            message: 'Invalid password',
          };
        }
      } else {
        return {
          success: false,
          message: 'Email not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async requestEmailChange(user_id: string, email: string) {
    try {
      const user = await UserRepository.getUserDetails(user_id);
      if (user) {
        const token = await UcodeRepository.createToken({
          userId: user.id,
          isOtp: true,
          email: email,
        });

        await this.mailService.sendOtpCodeToEmail({
          email: email,
          name: email,
          otp: token,
        });

        return {
          success: true,
          message: 'We have sent an OTP code to your email',
        };
      } else {
        return {
          success: false,
          message: 'User not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async changeEmail({
    user_id,
    new_email,
    token,
  }: {
    user_id: string;
    new_email: string;
    token: string;
  }) {
    try {
      const user = await UserRepository.getUserDetails(user_id);

      if (user) {
        const existToken = await UcodeRepository.validateToken({
          email: new_email,
          token: token,
          forEmailChange: true,
        });

        if (existToken) {
          await UserRepository.changeEmail({
            user_id: user.id,
            new_email: new_email,
          });

          // delete otp code
          await UcodeRepository.deleteToken({
            email: new_email,
            token: token,
          });

          return {
            success: true,
            message: 'Email updated successfully',
          };
        } else {
          return {
            success: false,
            message: 'Invalid token',
          };
        }
      } else {
        return {
          success: false,
          message: 'User not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // --------- 2FA ---------
  async generate2FASecret(user_id: string) {
    try {
      return await UserRepository.generate2FASecret(user_id);
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async verify2FA(user_id: string, token: string) {
    try {
      const isValid = await UserRepository.verify2FA(user_id, token);
      if (!isValid) {
        return {
          success: false,
          message: 'Invalid token',
        };
      }
      return {
        success: true,
        message: '2FA verified successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async enable2FA(user_id: string) {
    try {
      const user = await UserRepository.getUserDetails(user_id);
      if (user) {
        await UserRepository.enable2FA(user_id);
        return {
          success: true,
          message: '2FA enabled successfully',
        };
      } else {
        return {
          success: false,
          message: 'User not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async disable2FA(user_id: string) {
    try {
      const user = await UserRepository.getUserDetails(user_id);
      if (user) {
        await UserRepository.disable2FA(user_id);
        return {
          success: true,
          message: '2FA disabled successfully',
        };
      } else {
        return {
          success: false,
          message: 'User not found',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
  // --------- end 2FA ---------

  async googleLogin(
    email: string,
    // name: string,
    // first_name: string,
    // last_name: string,
    req: Request,
  ) {
    try {
      const user = await UserRepository.getUserByEmail(email);

      if (user) {
        return await this.login({ email: user.email, userId: user.id }, req);
        // const payload = { email: email, sub: user.id, role: user.type };
        // const token = this.jwtService.sign(payload);

        // return {
        //   success: true,
        //   token: token,
        //   type: user.type,
        // };
      } else {
        // Utility to generate username from email
        async function generateUniqueUsername(email: string) {
          const baseUsername = email.split('@')[0]; // take part before @
          let username = baseUsername;
          let counter = 1;

          // Keep checking until unique
          while (
            await UserRepository.exist({
              field: 'username',
              value: username,
            })
          ) {
            username = `${baseUsername}${counter}`;
            counter++;
          }

          return username;
        }

        // Usage before creating user
        const username = await generateUniqueUsername(email);

        const user = await UserRepository.createUser({
          email: email,
          username: username,
          password: '',
          type: 'user',
          email_verified_at: new Date(),
        });

        // create stripe customer account
        const stripeCustomer = await StripePayment.createCustomer({
          user_id: user.data.id,
          email: email,
          name: username,
        });

        if (stripeCustomer) {
          await this.prisma.user.update({
            where: {
              id: user.data.id,
            },
            data: {
              billing_id: stripeCustomer.id,
            },
          });
        }

        // const user = await UserRepository.createUser({
        //   email: email,
        //   // name: name,
        //   password: '',
        //   // first_name: first_name,
        //   // last_name: last_name,
        //   type: 'user',
        // });

        return await this.login(
          { email: user.data.email, userId: user.data.id },
          req,
        );
        // const payload = {
        //   email: email,
        //   sub: user.data.id,
        //   role: user.data.type,
        // };
        // const token = this.jwtService.sign(payload);

        // return {
        //   success: true,
        //   token: token,
        //   type: user.data.type,
        // };
      }
    } catch (error) {
      return {
        success: false,
        message: 'Failed to login',
      };
    }
  }
  async logoutCurrentDevice(userId: string, access_token: string) {
    await this.prisma.session.deleteMany({
      where: { user_id: userId, access_token: access_token },
    });
    return { success: true, message: 'Logged out from current device' };
  }

  async logoutAllDevices(userId: string) {
    await this.prisma.session.deleteMany({
      where: { user_id: userId },
    });
    return { success: true, message: 'Logged out from all devices' };
  }

  async logoutDeviceById(userId: string, sessionId: string) {
    await this.prisma.session.deleteMany({
      where: { user_id: userId, id: sessionId },
    });
    return { success: true, message: 'Logged out from selected device' };
  }

  private async getLocationByIpAddress(ip: string) {
    // hit ipinfo.io api to get location by ip address
    // if try with token if fail then try without token
    let data = null;
    try {
      const response = await fetch(
        `https://ipinfo.io/${ip}/json?token=${appConfig().app.ipinfo_token}`,
      );
      data = await response.json();
    } catch (error) {
      const response = await fetch(`https://ipinfo.io/${ip}/json`);
      data = await response.json();
    }

    if (data?.city && data?.country) {
      return `${data.city}, ${data.country}`;
    } else if (data?.region && data?.country) {
      return `${data.region}, ${data.country}`;
    } else if (data?.city) {
      return data.city;
    } else if (data?.region) {
      return data.region;
    } else if (data?.country) {
      return data.country;
    } else {
      return 'Unknown';
    }
  }

  async getUserDevices(userId: string) {
    const devices = await this.prisma.session.findMany({
      where: { user_id: userId },
      select: {
        id: true,
        device: true,
        ip: true,
        created_at: true,
        user_agent: true,
      },
    });

    const devicesWithLocation = await Promise.all(
      devices.map(async (device) => {
        const location = await this.getLocationByIpAddress(device.ip);
        return { ...device, location };
      }),
    );

    return { success: true, data: devicesWithLocation };
  }

  // All Experience service
  // --- Helper function ---
  private async getExperiences(userId: string): Promise<ExperienceJsonDto[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { experiences: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return (user.experiences as unknown as ExperienceJsonDto[]) || [];
  }

  // --- create new experience ---
  async addExperience(userId: string, dto: ExperienceJsonDto) {
    const experiences = await this.getExperiences(userId);

    const newExperience = { ...dto, id: uuidv4() };
    experiences.push(newExperience);

    return this.prisma.user.update({
      where: { id: userId },
      data: { experiences: experiences as any },
      select: {
        username: true,
        email: true,
        experiences: true,
      },
    });
  }

  // --- Update Experience ---
  async updateExperience(
    userId: string,
    experienceId: string,
    dto: Partial<UpdateExperienceJsonDto>,
  ) {
    let experiences = await this.getExperiences(userId);

    const index = experiences.findIndex((exp) => exp.id === experienceId);
    if (index === -1) {
      return {
        success: false,
        message: 'Experience not found',
      };
    }

    experiences[index] = { ...experiences[index], ...dto };

    return this.prisma.user.update({
      where: { id: userId },
      data: { experiences: experiences as any },
      select: {
        id: true,
        username: true,
        email: true,
        experiences: true,
      },
    });
  }

  // --- Delete experience ---
  async RemoveExperience(userId: string, experienceId: string) {
    let experiences = await this.getExperiences(userId);

    const initialLength = experiences.length;
    experiences = experiences.filter((exp) => exp.id !== experienceId);

    if (experiences.length === initialLength) {
      return {
        success: false,
        message: 'Experience not found for delete',
      };
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: { experiences: experiences as any },
      select: {
        id: true,
        username: true,
        email: true,
        experiences: true,
      },
    });
  }

  // --- replese all Experience  (Bulk Replace) ---
  async replaceAllExperiences(userId: string, dtos: ExperienceJsonDto[]) {
    const experiencesWithIds = dtos.map((exp) => ({
      ...exp,
      id: exp.id || uuidv4(),
    }));

    return this.prisma.user.update({
      where: { id: userId },
      data: { experiences: experiencesWithIds as any },
      select: {
        id: true,
        username: true,
        email: true,
        experiences: true,
      },
    });
  }

  // Get all experience
  async getAllExperiences(userId: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { experiences: true },
      });

      if (!user) {
        throw new NotFoundException(`User with ID "${userId}" not found.`);
      }

      const experiences = user.experiences as unknown as ExperienceJsonDto[];

      if (!Array.isArray(experiences)) {
        return {
          success: true,
          message: 'Experiences retrieved successfully.',
          data: [],
        };
      }

      return {
        success: true,
        message: 'Experiences retrieved successfully.',
        data: experiences,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      console.error(`Failed to get experiences for user ${userId}:`, error);
      return {
        success: false,
        message: 'An error occurred while fetching experiences.',
      };
    }
  }

  // Get a experience by experienceId
  async getExperienceById(userId: string, experienceId: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          experiences: true,
        },
      });

      if (!user) {
        throw new NotFoundException(`User with ID "${userId}" not found.`);
      }

      const experiences = user.experiences as unknown as ExperienceJsonDto[];

      if (!Array.isArray(experiences)) {
        throw new NotFoundException(
          `Experience with ID "${experienceId}" not found.`,
        );
      }

      const experience = experiences.find((exp) => exp.id === experienceId);

      if (!experience) {
        throw new NotFoundException(
          `Experience with ID "${experienceId}" not found in user's profile.`,
        );
      }

      return {
        success: true,
        message: 'Experience retrieved successfully.',
        data: experience,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      console.error(
        `Failed to get experience ${experienceId} for user ${userId}:`,
        error,
      );
      return {
        success: false,
        message: 'An error occurred while fetching the experience.',
      };
    }
  }

  // All certificate service
  // --- Helper Function for find user ---
  private async getCertificates(userId: string): Promise<CertificateJsonDto[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { certificates: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return (user.certificates as unknown as CertificateJsonDto[]) || [];
  }

  // --- Create a certificate ---
  async addCertificate(userId: string, dto: CertificateJsonDto) {
    const certificates = await this.getCertificates(userId);

    const newCertificate = { ...dto, id: uuidv4() };
    certificates.push(newCertificate);

    return this.prisma.user.update({
      where: { id: userId },
      data: { certificates: certificates as any },
      select: {
        id: true,
        username: true,
        email: true,
        certificates: true,
      },
    });
  }

  // --- Update a certificate ---
  async updateCertificate(
    userId: string,
    certificateId: string,
    dto: Partial<UpdateCertificateDto>,
  ) {
    let certificates = await this.getCertificates(userId);

    const index = certificates.findIndex((cert) => cert.id === certificateId);
    if (index === -1) {
      return {
        success: false,
        message: 'certificate not found',
      };
    }

    certificates[index] = { ...certificates[index], ...dto };

    return this.prisma.user.update({
      where: { id: userId },
      data: { certificates: certificates as any },
      select: {
        id: true,
        username: true,
        email: true,
        certificates: true,
      },
    });
  }

  // --- Delete a certificate ---
  async deleteCertificate(userId: string, certificateId: string) {
    let certificates = await this.getCertificates(userId);

    const initialLength = certificates.length;
    certificates = certificates.filter((cert) => cert.id !== certificateId);

    if (certificates.length === initialLength) {
      return {
        success: false,
        message: 'Certificate not found to delete',
      };
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: { certificates: certificates as any },
      select: {
        id: true,
        username: true,
        email: true,
        certificates: true,
      },
    });
  }

  // --- Replace all certificate (Bulk Replace) ---
  async replaceAllCertificates(userId: string, dtos: CertificateJsonDto[]) {
    const certificatesWithIds = dtos.map((cert) => ({
      ...cert,
      id: cert.id || uuidv4(),
    }));

    return this.prisma.user.update({
      where: { id: userId },
      data: { certificates: certificatesWithIds as any },
      select: {
        id: true,
        username: true,
        email: true,
        certificates: true,
      },
    });
  }

  // get all certificate
  async getAllCertificates(userId: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { certificates: true },
      });

      if (!user) {
        throw new NotFoundException(`User with ID "${userId}" not found.`);
      }

      const certificates = user.certificates as unknown as CertificateJsonDto[];

      if (!Array.isArray(certificates)) {
        return {
          success: true,
          message: 'Certificates retrieved successfully.',
          data: [],
        };
      }

      return {
        success: true,
        message: 'Certificates retrieved successfully.',
        data: certificates,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error(`Failed to get certificates for user ${userId}:`, error);
      return {
        success: false,
        message: 'An error occurred while fetching certificates.',
      };
    }
  }

  // get a certificate by certificateId
  async getCertificateById(userId: string, certificateId: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { certificates: true },
      });

      if (!user) {
        throw new NotFoundException(`User with ID "${userId}" not found.`);
      }

      const certificates = user.certificates as unknown as CertificateJsonDto[];

      if (!Array.isArray(certificates)) {
        throw new NotFoundException(
          `Certificate with ID "${certificateId}" not found.`,
        );
      }

      const certificate = certificates.find(
        (cert) => cert.id === certificateId,
      );

      if (!certificate) {
        throw new NotFoundException(
          `Certificate with ID "${certificateId}" not found in user's profile.`,
        );
      }

      return {
        success: true,
        message: 'Certificate retrieved successfully.',
        data: certificate,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error(
        `Failed to get certificate ${certificateId} for user ${userId}:`,
        error,
      );
      return {
        success: false,
        message: 'An error occurred while fetching the certificate.',
      };
    }
  }

  // All Portfolio service
  // --- Create a portfolio ---
  async createPortfolio(data: PortfolioCreationData) {
    const portfolio = await this.prisma.portfolio.create({
      data: {
        user_id: data.user_id,
        title: data.title,
        description: data.description,
        tags: data.tags,
        thumbnail: data.thumbnail,
        audio_demo: data.audio_demo,
      },
    });

    if (portfolio.thumbnail && !portfolio.thumbnail.startsWith('http')) {
      portfolio.thumbnail = `${portfolio.thumbnail}`;
    }
    if (portfolio.audio_demo && !portfolio.audio_demo.startsWith('http')) {
      portfolio.audio_demo = `${portfolio.audio_demo}`;
    }

    return portfolio;
  }
  // --- Update a portfolio ---
  async updateAPortfolio(userId: string, portfolioId: string, updateData: any) {
    const currentPortfolio = await this.prisma.portfolio.findUnique({
      where: { id: portfolioId },
    });

    if (!currentPortfolio) {
      throw new NotFoundException('Portfolio not found');
    }
    if (currentPortfolio.user_id !== userId) {
      return {
        success: false,
        message: 'Access to this resource is denied',
      };
    }

    if (updateData.thumbnail && currentPortfolio.thumbnail) {
      await SojebStorage.delete(
        `${appConfig().storageUrl.portfolio}${currentPortfolio.thumbnail}`,
      );
    }
    if (updateData.audio_demo && currentPortfolio.audio_demo) {
      await SojebStorage.delete(
        `${appConfig().storageUrl.portfolio}${currentPortfolio.audio_demo}`,
      );
    }

    const updatedPortfolio = await this.prisma.portfolio.update({
      where: { id: portfolioId },
      data: updateData,
    });

    return this.formatPortfolioUrls(updatedPortfolio);
  }

  // --- Delete a portfolio ---
  async deleteAPortfolio(userId: string, portfolioId: string) {
    const portfolioToDelete = await this.prisma.portfolio.findUnique({
      where: { id: portfolioId },
    });

    if (!portfolioToDelete) {
      throw new NotFoundException('Portfolio not found');
    }
    if (portfolioToDelete.user_id !== userId) {
      return {
        success: false,
        message: 'Access to this resource is denied',
      };
    }

    if (portfolioToDelete.thumbnail) {
      await SojebStorage.delete(
        `${appConfig().storageUrl.portfolio}/${portfolioToDelete.thumbnail}`,
      );
    }
    if (portfolioToDelete.audio_demo) {
      await SojebStorage.delete(
        `${appConfig().storageUrl.portfolio}/${portfolioToDelete.audio_demo}`,
      );
    }

    await this.prisma.portfolio.delete({
      where: { id: portfolioId },
    });

    return;
  }

  // Replace portfolio
  async replaceAllPortfolios(userId: string, dtos: UpsertPortfolioDto[]) {
    const currentPortfolios = await this.prisma.portfolio.findMany({
      where: { user_id: userId },
    });
    const currentPortfolioMap = new Map(
      currentPortfolios.map((p) => [p.id, p]),
    );
    const currentPortfolioIds = new Set(currentPortfolios.map((p) => p.id));
    const newPortfolioIds = new Set(dtos.map((p) => p.id).filter(Boolean));
    const idsToDelete = [...currentPortfolioIds].filter(
      (id) => !newPortfolioIds.has(id),
    );

    return this.prisma.$transaction(async (tx) => {
      if (idsToDelete.length > 0) {
        const portfoliosToDelete = currentPortfolios.filter((p) =>
          idsToDelete.includes(p.id),
        );
        for (const p of portfoliosToDelete) {
          if (p.thumbnail)
            await SojebStorage.delete(
              `${appConfig().storageUrl.portfolio}/${p.thumbnail}`,
            );
          if (p.audio_demo)
            await SojebStorage.delete(
              `${appConfig().storageUrl.portfolio}/${p.audio_demo}`,
            );
        }
        await tx.portfolio.deleteMany({ where: { id: { in: idsToDelete } } });
      }

      for (const dto of dtos) {
        const portfolioData = {
          title: dto.title,
          description: dto.description,
          thumbnail: dto.thumbnail,
          audio_demo: dto.audio_demo,
          tags: dto.tags,
        };

        if (dto.id && currentPortfolioMap.has(dto.id)) {
          const existingPortfolio = currentPortfolioMap.get(dto.id);
          if (
            dto.thumbnail &&
            dto.thumbnail !== existingPortfolio.thumbnail &&
            existingPortfolio.thumbnail
          ) {
            await SojebStorage.delete(
              `${appConfig().storageUrl.portfolio}/${existingPortfolio.thumbnail}`,
            );
          }
          if (
            dto.audio_demo &&
            dto.audio_demo !== existingPortfolio.audio_demo &&
            existingPortfolio.audio_demo
          ) {
            await SojebStorage.delete(
              `${appConfig().storageUrl.portfolio}/${existingPortfolio.audio_demo}`,
            );
          }
          await tx.portfolio.update({
            where: { id: dto.id },
            data: portfolioData,
          });
        } else {
          await tx.portfolio.create({
            data: { ...portfolioData, user_id: userId },
          });
        }
      }

      const finalPortfolios = await tx.portfolio.findMany({
        where: { user_id: userId },
        orderBy: { created_at: 'desc' },
      });

      return finalPortfolios.map((p) => this.formatPortfolioUrls(p));
    });
  }

  // Get all portfolio
  async getAllPortfolios(userId: string) {
    try {
      const portfolios = await this.prisma.portfolio.findMany({
        where: {
          user_id: userId,
        },
        orderBy: {
          created_at: 'desc',
        },
      });

      if (!portfolios || portfolios.length === 0) {
        return {
          success: true,
          message: 'No portfolios found for this user.',
          data: [],
        };
      }

      const formattedPortfolios = portfolios.map((portfolio) =>
        this.formatPortfolioUrls(portfolio),
      );

      return {
        success: true,
        message: 'Portfolios retrieved successfully.',
        data: formattedPortfolios,
      };
    } catch (error) {
      console.error(`Failed to get portfolios for user ${userId}:`, error);
      return {
        success: false,
        message: 'An error occurred while fetching portfolios.',
      };
    }
  }

  // Get a portfolio by portfolioId
  async getPortfolioById(userId: string, portfolioId: string) {
    try {
      const portfolio = await this.prisma.portfolio.findUnique({
        where: {
          id: portfolioId,
          user_id: userId,
        },
      });

      if (!portfolio) {
        throw new NotFoundException(
          `Portfolio with ID "${portfolioId}" not found.`,
        );
      }

      const formattedPortfolio = this.formatPortfolioUrls(portfolio);

      return {
        success: true,
        message: 'Portfolio retrieved successfully.',
        data: formattedPortfolio,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      console.error(`Failed to get portfolio ${portfolioId}:`, error);
      return {
        success: false,
        message: 'An error occurred while fetching the portfolio.',
      };
    }
  }

  // Private helper function for portfolio image url
  private formatPortfolioUrls(portfolio: Portfolio) {
    const portfolioWithUrls = {
      ...portfolio,
      thumbnail_url: null,
      audio_demo_url: null,
    };

    if (portfolio.thumbnail) {
      const filePath = `${appConfig().storageUrl.portfolio}${portfolio.thumbnail}`;
      portfolioWithUrls.thumbnail_url = SojebStorage.url(filePath);
    }

    if (portfolio.audio_demo) {
      const filePath = `${appConfig().storageUrl.portfolio}${portfolio.audio_demo}`;
      portfolioWithUrls.audio_demo_url = SojebStorage.url(filePath);
    }
    return portfolioWithUrls;
  }

  // Get musician about
  async getMusicianAbout(id: string) {
    try {
      const userInfoFromDb = await this.prisma.user.findUnique({
        where: { id: id, type: 'musician' },
        select: {
          id: true,
          name: true,
          username: true,
          title: true,
          about: true,
          experience: true,
          instrument: true,
          language: true,
          email: true,
          avatar: true,
          availability: true,
          total_earnings: true,
          _count: {
            select: {
              services: true,
            },
          },
          order_completed: true,
          created_at: true,
          city: true,
          country: true,
          average_rating: true,
          total_reviews: true,
          deleted_at: true,
          member_status: true,

        },
      });

      if (
        !userInfoFromDb ||
        userInfoFromDb.deleted_at ||
        userInfoFromDb.member_status === MemberStatus.Suspend ||
        userInfoFromDb.member_status === MemberStatus.Ban
      ) {
        return {
          success: false,
          message: 'User not found',
        };
      }

      delete userInfoFromDb.deleted_at;
      delete userInfoFromDb.member_status;


      let fullAvatarUrl = null;

      if (userInfoFromDb.avatar) {
        const imagePath = `${appConfig().storageUrl.avatar}/${userInfoFromDb.avatar}`;
        fullAvatarUrl = SojebStorage.url(imagePath);
      }

      const { _count, ...restOfUserInfo } = userInfoFromDb;

      const formattedUserInfo = {
        ...restOfUserInfo,
        avatar_url: fullAvatarUrl,
        services_count: _count.services,
      };

      return {
        success: true,
        message: 'get user info successfully',
        data: formattedUserInfo,
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  // set unavailability
  async setUnavailability(userId: string, dto: UnavailabilityDto) {
    // check if user has unavailability and upsert
    const unavailability = await this.prisma.unavailability.upsert({
      where: { user_id: userId },
      update: {
        unavailable_from: dto.unavailable_from,
        unavailable_to: dto.unavailable_to,
        reason: dto.reason,
      },
      create: {
        user_id: userId,
        unavailable_from: dto.unavailable_from,
        unavailable_to: dto.unavailable_to,
        reason: dto.reason,
      },
    });

    return {
      success: true,
      message: 'Unavailability set successfully',
      data: unavailability,
    };
  }

  // get unavailability
  async getUnavailability(userId: string) {
    const unavailability = await this.prisma.unavailability.findUnique({
      where: { user_id: userId },
    });

    if (!unavailability) {
      return {
        success: false,
        message: 'No unavailability found',
        data: null,
      };
    }
    return {
      success: true,
      message: 'Unavailability retrieved successfully',
      data: unavailability,
    };
  }


  private assertUserIsAccessible(user: {
    deleted_at?: Date | null;
    member_status?: MemberStatus | null;
  }) {
    if (user?.deleted_at) {
      throw new UnauthorizedException('Account deleted');
    }

    if (user?.member_status === MemberStatus.Suspend) {
      throw new UnauthorizedException('Account suspended');
    }

    if (user?.member_status === MemberStatus.Ban) {
      throw new UnauthorizedException('Account banned');
    }
  }


  async deleteMyAccount(userId: string, body: DeleteAccountDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        first_name: true,
        last_name: true,
        avatar: true,
        deleted_at: true,
        member_status: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.deleted_at) {
      throw new BadRequestException('Account already deleted');
    }

    if (!user.email) {
      throw new BadRequestException(
        'This account cannot be deleted with password',
      );
    }

    const isValidPassword = await UserRepository.validatePassword({
      email: user.email,
      password: body.password,
    });

    if (!isValidPassword) {
      throw new UnauthorizedException('Password not matched');
    }

    const deletedAt = new Date();
    const deletedEmail = user.email
      ? `deleted+${user.id}@deleted.local`
      : null;
    const deletedUsername = user.username ? `deleted_${user.id}` : null;

    const deletedAccountSnapshot = {
      email: user.email,
      username: user.username,
      name: user.name,
      first_name: user.first_name,
      last_name: user.last_name,
      avatar: user.avatar,
      reason: body.reason ?? null,
      deleted_at: deletedAt.toISOString(),
    };

    try {

      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: {
            name: "Deleted User",
            first_name: "Deleted",
            last_name: "User",
            avatar: null,
            deleted_at: deletedAt,
            online_status: 'inactive',
            email: deletedEmail,
            username: deletedUsername,
            deleted_account_snapshot: deletedAccountSnapshot,
            member_status: user.member_status,
          },
        });

        await tx.service.updateMany({
          where: { user_id: userId },
          data: {
            publish: false,
            status: ServiceStatus.Paused,
          },
        });

        await tx.userPushSubscription.deleteMany({
          where: { user_id: userId },
        });

        await tx.session.deleteMany({
          where: { user_id: userId },
        });
      });

    } catch (err) {
      console.error(err);
      throw err;
    }
    await this.redis.del(`refresh_token:${userId}`);

    return {
      success: true,
      message: 'Account deleted successfully',
    };
  }
}
