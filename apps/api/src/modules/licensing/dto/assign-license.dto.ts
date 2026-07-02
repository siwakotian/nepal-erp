import { IsDateString, IsString } from 'class-validator';

export class AssignLicenseDto {
  @IsString()
  tenantId!: string;

  @IsString()
  planId!: string;

  @IsDateString()
  startsAt!: string;

  @IsDateString()
  expiresAt!: string;
}
