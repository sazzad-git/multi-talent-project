import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateConversationDto {
  // @IsNotEmpty()
  // @IsString()
  // @ApiProperty({
  //   description: 'The id of the creator',
  // })
  creator_id?: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty({
    description: 'The id of the participant',
  })
  participant_id: string;

  @IsOptional()
  @IsString()
  @ApiProperty({
    description: 'The id of the service',
  })
  service_id?: string;

  @IsOptional()
  @IsString()
  @ApiProperty({
    description: 'The id of the order',
  })
  order_id?: string;
}
