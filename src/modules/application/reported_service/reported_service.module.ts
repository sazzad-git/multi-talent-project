import { Module } from '@nestjs/common';
import { ReportedServiceService } from './reported_service.service';
import { ReportedServiceController } from './reported_service.controller';

@Module({
  controllers: [ReportedServiceController],
  providers: [ReportedServiceService],
})
export class ReportedServiceModule {}
