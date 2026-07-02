import { IsArray, IsDateString, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class JournalLineDto {
  @IsOptional()
  @IsString()
  debitAccountId?: string;

  @IsOptional()
  @IsString()
  creditAccountId?: string;

  @IsNumber()
  debit!: number;

  @IsNumber()
  credit!: number;

  @IsOptional()
  @IsString()
  memo?: string;
}

export class CreateJournalEntryDto {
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

  @IsOptional()
  @IsString()
  narration?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => JournalLineDto)
  lines!: JournalLineDto[];
}
