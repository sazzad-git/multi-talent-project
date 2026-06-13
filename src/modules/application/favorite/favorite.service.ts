import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateFavoriteDto } from './dto/create-favorite.dto';
import { UpdateFavoriteDto } from './dto/update-favorite.dto';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class FavoriteService {
  constructor(private readonly prisma: PrismaService) { }
  async toggleFavorite(user_id: string, service_id: string) {
    try{
      const existing = await this.prisma.favoriteService.findUnique({
        where: {
          user_id_service_id: { user_id, service_id },
        },
      });
  
      if (existing) {
        await this.prisma.favoriteService.delete({
          where: { user_id_service_id: { user_id, service_id } },
        });
        return { success: true, message: 'Favorite removed successfully', data: { isFavorite: false } };
      } else {
        await this.prisma.favoriteService.create({
          data: { user_id, service_id },
        });
        return { success: true, message: 'Favorite added successfully', data: { isFavorite: true } };
      }
    }catch(error){
      throw new NotFoundException("Service not found");
    }
  }


  async findAll(user_id: string) {
    const favorites = await this.prisma.favoriteService.findMany({
      where: { user_id },
      select: {
        id: true,
        service_id: true,
        service: true,
      },
    });

    // array of service ids
    // const serviceIds = favorites.map((favorite) => favorite.service_id);

    return {
      success: true,
      message: 'Favorites fetched successfully',
      data: favorites,
    };
  }

  
}
