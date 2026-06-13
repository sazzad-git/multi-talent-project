import { Module } from '@nestjs/common';
import { WithdrawalRequestController } from './withdrawal-request.controller';
import { WithdrawalRequestService } from './withdrawal-request.service';

/**
 * Admin module boundary for withdrawal request operations.
 */
@Module({
  controllers: [WithdrawalRequestController],
  providers: [WithdrawalRequestService],
})
export class WithdrawalRequestModule {}
