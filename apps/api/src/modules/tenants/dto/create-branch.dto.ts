import { IsOptional, IsString } from 'class-validator';

export class CreateBranchDto {
  @IsString()
  tenantId!: string;

  @IsString()
  name!: string;

  @IsString()
  code!: string;

  @IsOptional()
  @IsString()
  address?: string;
}
