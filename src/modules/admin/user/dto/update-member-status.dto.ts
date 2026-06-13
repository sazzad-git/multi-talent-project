import { ApiProperty } from '@nestjs/swagger';
import { MemberStatus } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';

export class UpdateMemberStatusDto {
  @ApiProperty({
    description: 'User ID to update status for',
    example: 'clh...',
  })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    enum: MemberStatus,
    description: 'Member status to set (Warn, Suspend, Ban)',
    example: MemberStatus.Warn,
  })
  @IsEnum(MemberStatus)
  @IsNotEmpty()
  status: MemberStatus;
}
