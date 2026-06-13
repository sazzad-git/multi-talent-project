import { ApiProperty } from '@nestjs/swagger';
import { IsJSON, IsNotEmpty } from 'class-validator';

export class ReplaceAllPortfoliosBodyDto {
  @ApiProperty({
    description:
      'A JSON string of the portfolio array. Use placeholders for new files.',
    example:
      '[{"id":"cuid1", "title":"Project 1"}, {"title":"New Project", "thumbnail":"new_thumbnail_0"}]',
  })
  @IsJSON()
  @IsNotEmpty()
  portfolios: string;
}
