import { WithdrawalStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

/**
 * Request body DTO for admin status changes.
 */
export class UpdateWithdrawalStatusDto {
  @IsEnum(WithdrawalStatus)
  status: WithdrawalStatus;
}
