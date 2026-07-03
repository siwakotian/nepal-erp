import { Transform, Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { InvoiceItemDto } from './create-sales-invoice.dto';

export class CreatePurchaseInvoiceDto {
  @IsString()
  tenantId!: string;

  @IsString()
  vendorId!: string;

  @IsString()
  fiscalYearId!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  invoiceNo!: string;

  @IsDateString()
  dateAd!: string;

  @IsOptional()
  @IsString()
  dateBs?: string;

  @IsString()
  warehouseId!: string;

  @IsString()
  payableAccountId!: string;

  @IsString()
  purchaseAccountId!: string;

  @IsString()
  vatReceivableAccountId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items!: InvoiceItemDto[];
}
