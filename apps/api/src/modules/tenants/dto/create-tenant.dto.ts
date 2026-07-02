import { CalendarPreference } from '@prisma/client';
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateTenantDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  legalName?: string;

  @IsOptional()
  @IsString()
  panVatNumber?: string;

  @IsEnum(CalendarPreference)
  defaultCalendar: CalendarPreference = CalendarPreference.BOTH;

  @IsEmail()
  adminEmail!: string;

  @IsString()
  adminName!: string;

  @IsString()
  @MinLength(8)
  adminPassword!: string;
}
