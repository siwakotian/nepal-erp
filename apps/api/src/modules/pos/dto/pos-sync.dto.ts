import { IsArray, IsString } from 'class-validator';

export class PosSyncDto {
  @IsString()
  tenantId!: string;

  @IsString()
  terminalId!: string;

  @IsArray()
  operations!: Array<{
    id: string;
    type: string;
    payload: unknown;
    createdAt: string;
  }>;
}
