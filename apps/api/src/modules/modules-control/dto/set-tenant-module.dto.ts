import { IsBoolean, IsDateString, IsOptional, IsString } from 'class-validator';

export class SetTenantModuleDto {
  @IsString()
  tenantId!: string;

  @IsString()
  moduleKey!: string;

  @IsBoolean()
  enabled!: boolean;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
