import { IsDateString, IsNumber, IsOptional, IsString, Min } from 'class-validator';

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
  @Min(0.001)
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
