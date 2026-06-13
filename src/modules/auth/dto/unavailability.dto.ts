// create unavailability dto with proper validation and swagger documentation
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsDate, IsString, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class UnavailabilityDto {

@ApiProperty({
  description: 'The start date of the unavailability',
  example: '2025-01-01T00:00:00.000Z',
})
  @IsNotEmpty()
  @Type(() => Date)
  @IsDate()
  @ApiProperty()
  unavailable_from: Date;

  @ApiProperty({
    description: 'The end date of the unavailability',
    example: '2025-01-01T00:00:00.000Z',
  })
  @IsNotEmpty()
  @Type(() => Date)
  @IsDate()
  @ApiProperty()
  unavailable_to: Date;

  @ApiProperty({
    description: 'The reason for the unavailability',
    example: 'I am unavailable due to personal reasons',
  })
  @IsNotEmpty()
  @IsString()
  @ApiProperty()
  reason: string;  
}