import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
} from 'class-validator';

export class CreatePortfolioDto {
  @ApiProperty({
    description: 'Title of the portfolio item',
    example: 'Acoustic Cover Song',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    description: 'Detailed description of the project',
    example: 'This was a live performance recorded at...',
    required: false,
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'A list of tags related to the portfolio item',
    example: ['Live', 'Acoustic', 'Cover'],
    type: [String],
    required: false,
  })
  @IsOptional()
  @IsString({ each: true })
  tags?: string;

  user_id?: string;
}
