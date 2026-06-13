import { Module } from '@nestjs/common';
import { ServicesService } from './services.service';
import { ServicesController } from './services.controller';
import { UserModule } from 'src/modules/admin/user/user.module';

@Module({
  controllers: [ServicesController],
  providers: [ServicesService],
  imports: [UserModule],
})
export class ServicesModule {}
