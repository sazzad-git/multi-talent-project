import { IsOptional, IsString } from 'class-validator';

export class UnsubscribePushDto {
  @IsOptional()
  @IsString()
  endpoint?: string;

  @IsOptional()
  @IsString()
  deviceId?: string;
}