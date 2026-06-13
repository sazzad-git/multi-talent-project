import { IsEnum, IsNotEmpty } from 'class-validator';

export enum ServiceStatus {
  Active = 'Active',
  Draft = 'Draft',
  Paused = 'Paused',
  UnderReview = 'Under_Review',
}

export class UpdateServiceStatusDto {
  @IsNotEmpty()
  @IsEnum(ServiceStatus)
  status: ServiceStatus;
}
