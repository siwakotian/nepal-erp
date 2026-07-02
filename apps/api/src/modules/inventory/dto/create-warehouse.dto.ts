import { IsString } from 'class-validator';

export class CreateWarehouseDto {
  @IsString()
  tenantId!: string;

  @IsString()
  name!: string;

  @IsString()
  code!: string;
}
