import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, Min, Max, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateReviewDto {
  @ApiPropertyOptional({ example: 4, description: 'Rating value (1-5)' })
  @IsOptional()
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({ example: 'Updated comment', required: false })
  @IsOptional()
  @IsString()
  comment?: string;
}
