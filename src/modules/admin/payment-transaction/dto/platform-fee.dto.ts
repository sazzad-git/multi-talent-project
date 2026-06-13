import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsBoolean } from 'class-validator';

export class PlatformFeeDto {
  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  artist_platform_fee?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  musician_platform_fee?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  minimum_withdrawal_amount?: number;

  @ApiProperty({ required: false })
  @IsBoolean()
  @IsOptional()
  auto_payout?: boolean;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  clearance_time?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  refund_time?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  platform_fee?: number;
}
