import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class CreateReportedServiceDto {
  @IsString()
  service_id: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  reason?: string;

  @IsBoolean()
  @IsOptional()
  status?: boolean;
}
