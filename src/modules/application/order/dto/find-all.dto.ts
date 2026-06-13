// find all orders dto which contains user_id, status, limit, page
import { OrderStatus } from '@prisma/client';
import { IsOptional, IsEnum } from 'class-validator';
import { Transform } from 'class-transformer';

export class FindAllOrdersDto {
  user_id?: string;

  @IsEnum(OrderStatus)
  @IsOptional()
  status?: OrderStatus;

  // transform limit to number and default to 10
  @Transform(({ value }) => Number(value))
  @IsOptional()
  limit?: number = 10;

  @Transform(({ value }) => Number(value))
  @IsOptional()
  page?: number = 1;
}
