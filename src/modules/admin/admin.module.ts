import { Module } from '@nestjs/common';
import { FaqModule } from './faq/faq.module';
import { ContactModule } from './contact/contact.module';
import { WebsiteInfoModule } from './website-info/website-info.module';
import { PaymentTransactionModule } from './payment-transaction/payment-transaction.module';
import { UserModule } from './user/user.module';
import { NotificationModule } from './notification/notification.module';
import { HelpCenterModule } from './help_center/help_center.module';
import { ServiceModule } from './service/service.module';
import { WithdrawalRequestModule } from './withdrawal-request/withdrawal-request.module';
import { AdminWalletModule } from './wallet/wallet.module';

@Module({
  imports: [
    FaqModule,
    ContactModule,
    WebsiteInfoModule,
    PaymentTransactionModule,
    UserModule,
    NotificationModule,
    HelpCenterModule,
    ServiceModule,
    WithdrawalRequestModule,
    AdminWalletModule,
  ],
})
export class AdminModule {}
