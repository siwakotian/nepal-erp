import { IsDateString, IsString } from 'class-validator';

export class CreateFiscalYearDto {
  @IsString()
  tenantId!: string;

  @IsString()
  label!: string;

  @IsDateString()
  startAd!: string;

  @IsDateString()
  endAd!: string;

  @IsString()
  startBs!: string;

  @IsString()
  endBs!: string;
}
