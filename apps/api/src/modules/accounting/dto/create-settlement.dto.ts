import { Transform } from 'class-transformer';
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateReceiptDto {
  @IsString()
  tenantId!: string;

  @IsString()
  fiscalYearId!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  voucherNo!: string;

  @IsDateString()
  dateAd!: string;

  @IsOptional()
  @IsString()
  dateBs?: string;

  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsString()
  cashAccountId!: string;

  @IsString()
  receivableAccountId!: string;

  @IsOptional()
  @IsString()
  narration?: string;
}

export class CreatePaymentDto {
  @IsString()
  tenantId!: string;

  @IsString()
  fiscalYearId!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  voucherNo!: string;

  @IsDateString()
  dateAd!: string;

  @IsOptional()
  @IsString()
  dateBs?: string;

  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsString()
  cashAccountId!: string;

  @IsString()
  payableAccountId!: string;

  @IsOptional()
  @IsString()
  narration?: string;
}
