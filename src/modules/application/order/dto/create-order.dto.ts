import { Type } from 'class-transformer';
import { IsNumber, IsString, IsOptional, IsObject, IsInt, IsNotEmpty, ValidateNested, IsArray } from 'class-validator';

class ExtraServiceDTO {
  @IsString()
  @IsOptional()
  title: string;

  @IsNumber()
  @IsOptional()
  amount: number;
}

export class CreateOrderDto {

  @IsNotEmpty()
  @IsString()
  service_id: string;

  @IsNotEmpty()
  @IsString()
  package_name: string;

   @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExtraServiceDTO)
  extra_services: ExtraServiceDTO[];

  @IsNotEmpty()
  @Type(() => Number)
  @IsInt()
  quantity: number;

  order_user_id?: string
}
