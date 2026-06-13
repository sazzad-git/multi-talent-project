import { Type } from 'class-transformer';
import { IsNumber, IsString, IsOptional, IsObject, IsInt, IsNotEmpty, ValidateNested, IsArray } from 'class-validator';

export class TimeExtensionDto {

    @IsNotEmpty()
    @IsString()
    extends: string;

    @IsNotEmpty()
    @IsString()
    reason: string;


}
