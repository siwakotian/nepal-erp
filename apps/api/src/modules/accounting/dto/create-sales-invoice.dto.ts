import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

export class InvoiceItemDto {
  @IsString()
  itemId!: string;

  @IsNumber()
  quantity!: number;

  @IsNumber()
  rate!: number;

  @IsNumber()
  vatRate!: number;
}

export class CreateSalesInvoiceDto {
  @IsString()
  tenantId!: string;

  @IsString()
  customerId!: string;

  @IsString()
  fiscalYearId!: string;

  @IsString()
  invoiceNo!: string;

  @IsDateString()
  dateAd!: string;

  @IsOptional()
  @IsString()
  dateBs?: string;

  @IsString()
  warehouseId!: string;

  @IsString()
  receivableAccountId!: string;

  @IsString()
  salesAccountId!: string;

  @IsString()
  vatPayableAccountId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items!: InvoiceItemDto[];
}
