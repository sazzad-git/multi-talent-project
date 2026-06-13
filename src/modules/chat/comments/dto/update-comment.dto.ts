import { PartialType } from '@nestjs/swagger';
import { CreateCommentDto } from './create-comment.dto';
import { IsOptional, IsString } from 'class-validator';

export class UpdateCommentDto {
  @IsOptional()
  like?: boolean;

  @IsString()
  @IsOptional()
  comment?: string;

  @IsOptional()
  dislike?: boolean;
}
