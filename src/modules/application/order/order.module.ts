import { Module } from '@nestjs/common';
import { OrderService } from './order.service';
import { OrderController } from './order.controller';
import { ConversationModule } from 'src/modules/chat/conversation/conversation.module';
import { ConversationService } from 'src/modules/chat/conversation/conversation.service';
import { OrderClearanceCronService } from './order-clearance.cron.service';

@Module({
  imports: [ConversationModule],
  controllers: [OrderController],
  providers: [OrderService, ConversationService, OrderClearanceCronService],
})
export class OrderModule {}
