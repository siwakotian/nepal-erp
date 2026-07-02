import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateItemDto {
  @IsString()
  tenantId!: string;

  @IsString()
  sku!: string;

  @IsString()
  name!: string;

  @IsString()
  unit!: string;

  @IsNumber()
  saleRate!: number;

  @IsNumber()
  purchaseRate!: number;

  @IsOptional()
  @IsNumber()
  vatRate?: number;
}
