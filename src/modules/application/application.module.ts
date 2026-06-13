import { Module } from '@nestjs/common';
import { NotificationModule } from './notification/notification.module';
import { ContactModule } from './contact/contact.module';
import { FaqModule } from './faq/faq.module';
import { ServicesModule } from './services/services.module';
import { ReviewsModule } from './reviews/reviews.module';
import { HelpCenterModule } from './help_center/help_center.module';
import { OrderModule } from './order/order.module';
import { FavoriteModule } from './favorite/favorite.module';
import { ReportedServiceModule } from './reported_service/reported_service.module';
import { WalletModule } from './wallet/wallet.module';
@Module({
  imports: [NotificationModule, ContactModule, FaqModule, ServicesModule, ReviewsModule, HelpCenterModule, OrderModule, FavoriteModule, ReportedServiceModule, WalletModule],
})
export class ApplicationModule { }
