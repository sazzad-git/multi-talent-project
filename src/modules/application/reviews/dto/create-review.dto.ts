import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min, Max, IsOptional, IsString, } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateReviewDto {
  @ApiProperty({ example: 5, description: 'Rating value (1-5)' })
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiProperty({ example: 'Great service!', required: false })
  @IsOptional()
  @IsString()
  comment?: string;

  reviewed_by_id?: string;
  service_owner_id?: string;
  service_id?: string;

  @ApiProperty({ example: 'order_cuid', description: 'Reviewed order ID' })
  @IsString()
  order_id: string;
}
