// create-service.dto.ts
import { Transform, Type } from 'class-transformer';
import { IsString, IsOptional, IsBoolean, IsArray, IsNumber, IsObject, Matches, ValidateNested } from 'class-validator';


class ExtraService {
  @IsString()
  title: string;

  @IsNumber()
  amount: number;
}

const normalizeRevisionCount = ({ value }) => {
  if (value === null || value === undefined) return undefined;

  const normalizedValue = String(value).trim();
  if (normalizedValue === '') return undefined;
  if (normalizedValue.toLowerCase() === 'unlimited') return 'Unlimited';
  return normalizedValue;
};


export class CreateServiceDto {
  // Step 1
  @IsOptional()
  @IsString()
  step_number: string;

  @IsOptional()
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description: string;

  @IsOptional()
  @IsString()
  talent: string;

  @IsOptional()
  @IsString()
  category: string;

  @IsOptional()
  @IsString()
  genres: string;

  @IsOptional()
  @IsString()
  sound_type: string;

  @IsOptional()
  @IsArray()
  tags: string[];

  // Step 2 - Basic, Standard, Premium Prices & Details
  // Basic
  @IsOptional()
  @IsNumber()
  basic_price?: number;

  @IsOptional()
  @IsString()
  basic_description?: string;

  @IsOptional()
  @IsString()
  basic_duration?: string;

  @IsOptional()
  @IsString()
  basic_delivery_time?: string;

  @IsOptional()
  @Transform(normalizeRevisionCount)
  @IsString()
  @Matches(/^(\d+|Unlimited)$/i, {
    message: "basic_number_of_revisions must be a whole number or 'Unlimited'",
  })
  basic_number_of_revisions?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  basic_hq_audio?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  basic_backing_track_sync?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  basic_priority_support?: boolean;

  // Standard
  @IsOptional()
  @IsNumber()
  standard_price?: number;

  @IsOptional()
  @IsString()
  standard_description?: string;

  @IsOptional()
  @IsString()
  standard_duration?: string;

  @IsOptional()
  @IsString()
  standard_delivery_time?: string;

  @IsOptional()
  @Transform(normalizeRevisionCount)
  @IsString()
  @Matches(/^(\d+|Unlimited)$/i, {
    message: "standard_number_of_revisions must be a whole number or 'Unlimited'",
  })
  standard_number_of_revisions?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  standard_hq_audio?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  standard_backing_track_sync?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  standard_priority_support?: boolean;

  // Premium
  @IsOptional()
  @IsNumber()
  premium_price?: number;

  @IsOptional()
  @IsString()
  premium_description?: string;

  @IsOptional()
  @IsString()
  premium_duration?: string;

  @IsOptional()
  @IsString()
  premium_delivery_time?: string;

  @IsOptional()
  @Transform(normalizeRevisionCount)
  @IsString()
  @Matches(/^(\d+|Unlimited)$/i, {
    message: "premium_number_of_revisions must be a whole number or 'Unlimited'",
  })
  premium_number_of_revisions?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  premium_hq_audio?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  premium_backing_track_sync?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  premium_priority_support?: boolean;

  // Extra services
  // @IsOptional()
  // extra_services: object;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExtraService)
  extra_services?: ExtraService[];

  // Step 3
  @IsOptional()
  faqs: object[];

  // Step 4
  @IsOptional()
  @IsArray()
  thumbnails: string[];

  @IsOptional()
  @IsArray()
  audio_demos: string[];

  // Step 5
  @IsOptional()
  buyer_requirements: object[];

  user_id?: string;

  // Publish flag
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  publish?: boolean;


 
}

