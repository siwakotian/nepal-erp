import { IsDateString, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateReceiptDto {
  @IsString()
  tenantId!: string;

  @IsString()
  fiscalYearId!: string;

  @IsString()
  voucherNo!: string;

  @IsDateString()
  dateAd!: string;

  @IsOptional()
  @IsString()
  dateBs?: string;

  @IsNumber()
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

  @IsString()
  voucherNo!: string;

  @IsDateString()
  dateAd!: string;

  @IsOptional()
  @IsString()
  dateBs?: string;

  @IsNumber()
  amount!: number;

  @IsString()
  cashAccountId!: string;

  @IsString()
  payableAccountId!: string;

  @IsOptional()
  @IsString()
  narration?: string;
}
