import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req } from '@nestjs/common';
import { FavoriteService } from './favorite.service';
import { CreateFavoriteDto } from './dto/create-favorite.dto';
import { UpdateFavoriteDto } from './dto/update-favorite.dto';
import { Request } from 'express';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';

@Controller('favorite')
export class FavoriteController {
  constructor(private readonly favoriteService: FavoriteService) {}

  @ApiOperation({ summary: 'Toggle favorite' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post()
  async toggleFavorite(@Body() createFavoriteDto: CreateFavoriteDto, @Req() req: Request) {
    return await this.favoriteService.toggleFavorite(req.user.userId, createFavoriteDto.service_id);
  }

  @ApiOperation({ summary: 'Get all favorites' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get()
  async findAll(@Req() req: Request) {
    return await this.favoriteService.findAll(req.user.userId);
  }
}
