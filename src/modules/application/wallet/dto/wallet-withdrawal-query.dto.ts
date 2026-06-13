import { WithdrawalStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, Max, Min } from 'class-validator';

/**
 * Query DTO for listing withdrawal requests in application wallet endpoints.
 */
export class WalletWithdrawalQueryDto {
  @IsOptional()
  @IsEnum(WithdrawalStatus)
  status?: WithdrawalStatus;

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
