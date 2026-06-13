import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class DeleteAccountDto {
  @ApiProperty({ example: 'current-password' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ example: 'No longer using this account' })
  @IsString()
  @IsNotEmpty()
  reason?: string;
}