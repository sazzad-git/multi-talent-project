import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateCommentDto {
  @IsString()
  @IsNotEmpty()
  comment: string;

  @IsString()
  @IsOptional()
  time?: string;

  @IsString()
  @IsNotEmpty()
  message_id: string;

  @IsOptional()
  @IsString()
  parent_id?: string;

  @IsString()
  @IsOptional()
  file_name?: string;
}
