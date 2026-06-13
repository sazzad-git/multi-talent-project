import { WithdrawalStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, Max, Min } from 'class-validator';

/**
 * Query DTO for admin withdrawal request listing.
 */
export class WithdrawalRequestQueryDto {
  @IsOptional()
  @IsEnum(WithdrawalStatus)
  status?: WithdrawalStatus;

  @IsOptional()
  @IsString()
  user_id?: string;

  @IsOptional()
  @IsString()
  search?: string;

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
