import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { InvoiceItemDto } from './create-sales-invoice.dto';

export class CreatePurchaseInvoiceDto {
  @IsString()
  tenantId!: string;

  @IsString()
  vendorId!: string;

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
  payableAccountId!: string;

  @IsString()
  purchaseAccountId!: string;

  @IsString()
  vatReceivableAccountId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items!: InvoiceItemDto[];
}
