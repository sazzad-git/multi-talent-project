import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString } from "class-validator";

export class CreateFavoriteDto {

  @IsNotEmpty()
  @IsString()
  @ApiProperty({
    description: 'The id of the service',
  })
  service_id: string;
}
