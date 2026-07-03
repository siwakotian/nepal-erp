import { IsDateString, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateStockTransferDto {
  @IsString()
  tenantId!: string;

  @IsString()
  itemId!: string;

  @IsString()
  fromWarehouseId!: string;

  @IsString()
  toWarehouseId!: string;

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
