import { Injectable } from '@nestjs/common';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { CreateItemDto } from './dto/create-item.dto';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  async createItem(dto: CreateItemDto, actorId?: string) {
    const item = await this.prisma.item.create({
      data: { ...dto, vatRate: dto.vatRate ?? 13 },
    });
    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'item.created',
      entity: 'Item',
      entityId: item.id,
    });
    return item;
  }

  async createWarehouse(dto: CreateWarehouseDto, actorId?: string) {
    const warehouse = await this.prisma.warehouse.create({ data: dto });
    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'warehouse.created',
      entity: 'Warehouse',
      entityId: warehouse.id,
    });
    return warehouse;
  }

  stockLedger(tenantId: string, itemId: string) {
    return this.prisma.stockMovement.findMany({
      where: { tenantId, itemId },
      orderBy: { dateAd: 'asc' },
    });
  }
}
