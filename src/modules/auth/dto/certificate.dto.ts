import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
} from 'class-validator';

export class CertificateJsonDto {
  @ApiProperty({
    description: 'Unique CUID for the certificate entry',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ example: 'Advanced Music Theory' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 'Berklee College of Music' })
  @IsString()
  @IsNotEmpty()
  issuing_organization: string;

  @ApiProperty({ example: '2022-06-15' })
  @IsDateString()
  issue_date: string;

  @ApiProperty({ example: 'https://certs.berklee.edu/12345', required: false })
  @IsOptional()
  @IsUrl()
  credential_url?: string;
}
