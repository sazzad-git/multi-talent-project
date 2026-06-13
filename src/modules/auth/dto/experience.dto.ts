import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class ExperienceJsonDto {
  @ApiProperty({
    description: 'Unique ID for the experience entry',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ example: 'Lead Guitarist' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 'Rock Band Co.' })
  @IsString()
  @IsNotEmpty()
  company: string;

  @ApiProperty({ example: '2020-01-01' })
  @IsDateString()
  start_date: string;

  @ApiProperty({ example: '2022-12-31', required: false })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiProperty({ example: 'Played over 50 concerts...', required: false })
  @IsOptional()
  @IsString()
  description?: string;
}
