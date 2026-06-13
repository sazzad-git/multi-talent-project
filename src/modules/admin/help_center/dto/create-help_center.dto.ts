import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsArray, IsOptional, IsString } from 'class-validator';
import { category_help_center, visibility_help_center, status_help_center } from '@prisma/client';

export class CreateHelpCenterDto {
  @ApiPropertyOptional({ example: 'How to reset password?', description: 'Title of the help center article' })
  @IsOptional()
  @IsString()
  title?: string;
  
  @ApiPropertyOptional({ example: 'how-to-reset-password' })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiPropertyOptional({ enum: category_help_center, example: category_help_center.Account_Settings_And_Security })
  @IsOptional()
  @IsEnum(category_help_center)
  category?: category_help_center;

  @ApiPropertyOptional({ enum: visibility_help_center, example: visibility_help_center.public })
  @IsOptional()
  @IsEnum(visibility_help_center)
  visibility?: visibility_help_center;
  
  @ApiPropertyOptional({ enum: status_help_center, example: status_help_center.published })
  @IsOptional()
  @IsEnum(status_help_center)
  status?: status_help_center;
  
  @ApiPropertyOptional({ example: 'Follow these steps to reset your password...', description: 'Content of the article' })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({ example: 'Short summary of the article' })
  @IsOptional()
  @IsString()
  short_description?: string;

  @ApiPropertyOptional({ example: ['account', 'security'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  popular?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  featured?: boolean;
}
