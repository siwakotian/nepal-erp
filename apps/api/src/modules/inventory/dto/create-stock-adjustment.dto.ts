import { IsDateString, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateStockAdjustmentDto {
  @IsString()
  tenantId!: string;

  @IsString()
  itemId!: string;

  @IsString()
  warehouseId!: string;

  @IsNumber()
  quantity!: number;

  @IsDateString()
  dateAd!: string;

  @IsOptional()
  @IsString()
  dateBs?: string;

  @IsOptional()
  @IsString()
  reference?: string;
}
