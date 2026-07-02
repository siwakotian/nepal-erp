import { IsEmail, IsOptional, IsString } from 'class-validator';

export class CreateCustomerDto {
  @IsString()
  tenantId!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  panVatNo?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

export class CreateVendorDto extends CreateCustomerDto {}
