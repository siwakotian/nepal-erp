import { Injectable } from '@nestjs/common';
import { StockMovementType } from '@prisma/client';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { CreateItemDto } from './dto/create-item.dto';
import { CreateStockAdjustmentDto } from './dto/create-stock-adjustment.dto';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  items(tenantId: string) {
    return this.prisma.item.findMany({
      where: { tenantId },
      orderBy: [{ sku: 'asc' }],
    });
  }

  warehouses(tenantId: string) {
    return this.prisma.warehouse.findMany({
      where: { tenantId },
      orderBy: [{ code: 'asc' }],
    });
  }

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

  async createStockAdjustment(dto: CreateStockAdjustmentDto, actorId?: string) {
    const movement = await this.prisma.stockMovement.create({
      data: {
        tenantId: dto.tenantId,
        itemId: dto.itemId,
        warehouseId: dto.warehouseId,
        type: StockMovementType.ADJUSTMENT,
        quantity: dto.quantity,
        dateAd: new Date(dto.dateAd),
        dateBs: dto.dateBs,
        reference: dto.reference,
      },
      include: { item: true, warehouse: true },
    });
    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'stock.adjusted',
      entity: 'StockMovement',
      entityId: movement.id,
      metadata: { itemId: dto.itemId, warehouseId: dto.warehouseId, quantity: dto.quantity },
    });
    return movement;
  }

  stockLedger(tenantId: string, itemId?: string) {
    return this.prisma.stockMovement.findMany({
      where: { tenantId, ...(itemId ? { itemId } : {}) },
      include: { item: true, warehouse: true },
      orderBy: [{ dateAd: 'desc' }],
      take: 100,
    });
  }

  async stockValuation(tenantId: string) {
    const [items, movements] = await Promise.all([
      this.prisma.item.findMany({ where: { tenantId, active: true }, orderBy: [{ sku: 'asc' }] }),
      this.prisma.stockMovement.findMany({ where: { tenantId }, select: { itemId: true, quantity: true } }),
    ]);
    const quantities = new Map<string, number>();
    for (const movement of movements) {
      quantities.set(movement.itemId, (quantities.get(movement.itemId) ?? 0) + Number(movement.quantity));
    }

    return items.map((item) => {
      const quantity = quantities.get(item.id) ?? 0;
      const purchaseRate = Number(item.purchaseRate);
      return {
        itemId: item.id,
        sku: item.sku,
        name: item.name,
        unit: item.unit,
        quantity,
        purchaseRate,
        value: quantity * purchaseRate,
      };
    });
  }

  async warehouseStock(tenantId: string) {
    const movements = await this.prisma.stockMovement.findMany({
      where: { tenantId },
      include: { item: true, warehouse: true },
      orderBy: [{ warehouse: { code: 'asc' } }, { item: { sku: 'asc' } }],
    });
    const balances = new Map<
      string,
      {
        itemId: string;
        sku: string;
        itemName: string;
        unit: string;
        warehouseId: string;
        warehouseCode: string;
        warehouseName: string;
        quantity: number;
      }
    >();

    for (const movement of movements) {
      const key = `${movement.warehouseId}:${movement.itemId}`;
      const current = balances.get(key) ?? {
        itemId: movement.itemId,
        sku: movement.item.sku,
        itemName: movement.item.name,
        unit: movement.item.unit,
        warehouseId: movement.warehouseId,
        warehouseCode: movement.warehouse.code,
        warehouseName: movement.warehouse.name,
        quantity: 0,
      };
      current.quantity += Number(movement.quantity);
      balances.set(key, current);
    }

    return Array.from(balances.values()).filter((row) => row.quantity !== 0);
  }
}
