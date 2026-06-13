import { Module } from '@nestjs/common';
import { WalletModule } from 'src/modules/application/wallet/wallet.module';
import { AdminWalletController } from './wallet.controller';
import { AdminWalletService } from './wallet.service';

@Module({
  imports: [WalletModule],
  controllers: [AdminWalletController],
  providers: [AdminWalletService],
})
export class AdminWalletModule {}
