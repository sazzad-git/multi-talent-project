import { IsArray, IsOptional, IsString } from 'class-validator';

export class SendPromotionalNotificationDto {
  @IsString()
  title: string;

  @IsString()
  text: string;

  @IsOptional()
  @IsArray()
  user_ids?: string[];

  @IsOptional()
  @IsString()
  user_type?: string;
}