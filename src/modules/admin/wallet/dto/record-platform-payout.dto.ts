import { Transform } from 'class-transformer';
import { IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';

export class RecordPlatformPayoutDto {
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @IsPositive()
  amount: number;

  @IsOptional()
  @IsString()
  reference_id?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
