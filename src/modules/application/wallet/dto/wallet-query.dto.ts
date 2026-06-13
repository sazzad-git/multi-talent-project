import { TransactionStatus, TransactionType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, Max, Min } from 'class-validator';

export class WalletQueryDto {
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @IsOptional()
  @IsEnum(TransactionStatus)
  status?: TransactionStatus;

  @Transform(({ value }) => Number(value))
  @IsOptional()
  @Min(1)
  page?: number = 1;

  @Transform(({ value }) => Number(value))
  @IsOptional()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}
