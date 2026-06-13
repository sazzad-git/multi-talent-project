import { BadRequestException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { MessageType } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateMessageDto {
  // @IsNotEmpty()
  // @IsString()
  // @ApiProperty()
  // receiver_id: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty()
  conversation_id: string;

  @IsOptional()
  @IsString()
  @ApiProperty()
  message?: string;

  @IsOptional()
  @IsString({ each: true })
  @ApiProperty()
  attachments?: string[];

  @IsEnum(MessageType, {
    message: `Message type must be a valid enum value`,
  })
  @IsNotEmpty()
  message_type: MessageType;

  @Transform(({ value, key }) => {
    // Only attempt to parse if it's a non-empty string
    if (typeof value === 'string' && value.trim() !== '') {
      try {
        return JSON.parse(value);
      } catch (e) {
        // Provide a more specific error message
        throw new BadRequestException(`${key} must be a valid JSON string.`);
      }
    }
    return value;
  })
  @IsObject()
  @IsOptional()
  metadata?: any;
}
