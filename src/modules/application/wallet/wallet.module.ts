import { Module } from '@nestjs/common';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';
import { StripeModule } from 'src/modules/payment/stripe/stripe.module';
import { ConversationService } from 'src/modules/chat/conversation/conversation.service';

@Module({
  imports: [StripeModule],
  controllers: [WalletController],
  providers: [WalletService, ConversationService],
  exports: [WalletService],
})
export class WalletModule {}
