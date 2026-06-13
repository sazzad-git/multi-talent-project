import { Transform } from 'class-transformer';
import { IsOptional, IsString, Max, Min } from 'class-validator';

export class AdminWalletQueryDto {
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
