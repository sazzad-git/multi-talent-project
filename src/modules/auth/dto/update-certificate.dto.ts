import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
} from 'class-validator';

export class UpdateCertificateDto {
  @ApiProperty({ example: 'Advanced Music Theory' })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({ example: 'Berklee College of Music' })
  @IsString()
  @IsOptional()
  issuing_organization?: string;

  @ApiProperty({ example: '2022-06-15' })
  @IsDateString()
  @IsOptional()
  issue_date?: string;

  @ApiProperty({ example: 'https://certs.berklee.edu/12345', required: false })
  @IsOptional()
  @IsUrl()
  credential_url?: string;
}
