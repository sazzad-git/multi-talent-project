// dto for pay order using wallet balance
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class PayForOrderDto {
  @ApiProperty({
    description: 'ID of the order to pay for',
    example: 'order_1234567890',
  })
  @IsNotEmpty()
  @IsString()
  orderId: string;
}