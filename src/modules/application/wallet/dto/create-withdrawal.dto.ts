import { Transform } from 'class-transformer';
import { IsNumber, IsPositive } from 'class-validator';

export class CreateWithdrawalDto {
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @IsPositive()
  amount: number;
}
