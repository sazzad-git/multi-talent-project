import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdateExperienceJsonDto {
  @ApiProperty({ example: 'Lead Guitarist' })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({ example: 'Rock Band Co.' })
  @IsString()
  @IsOptional()
  company?: string;

  @ApiProperty({ example: '2020-01-01' })
  @IsDateString()
  @IsOptional()
  start_date?: string;

  @ApiProperty({ example: '2022-12-31', required: false })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiProperty({ example: 'Played over 50 concerts...', required: false })
  @IsOptional()
  @IsString()
  description?: string;
}
