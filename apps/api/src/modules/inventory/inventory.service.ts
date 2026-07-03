import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { CreateItemDto } from './dto/create-item.dto';
import { CreateStockAdjustmentDto } from './dto/create-stock-adjustment.dto';
import { CreateStockTransferDto } from './dto/create-stock-transfer.dto';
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
    const existingItem = await this.prisma.item.findFirst({
      where: { tenantId: dto.tenantId, sku: { equals: dto.sku, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingItem) throw new BadRequestException(`Item SKU ${dto.sku} already exists`);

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
    const existingWarehouse = await this.prisma.warehouse.findFirst({
      where: { tenantId: dto.tenantId, code: { equals: dto.code, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingWarehouse) throw new BadRequestException(`Warehouse code ${dto.code} already exists`);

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

  async setItemStatus(id: string, active: boolean, actorId?: string, actorTenantId?: string) {
    const existing = await this.prisma.item.findUnique({ where: { id } });
    if (!existing) throw new BadRequestException('Item not found');
    if (actorTenantId && existing.tenantId !== actorTenantId) throw new ForbiddenException('Cannot access another tenant');
    if (!active) {
      const stock = await this.prisma.stockMovement.aggregate({
        where: { tenantId: existing.tenantId, itemId: id },
        _sum: { quantity: true },
      });
      const quantity = Number(stock._sum.quantity ?? 0);
      if (Math.abs(quantity) > 0.0005) {
        throw new BadRequestException(`Cannot deactivate item with stock balance ${quantity}`);
      }
    }

    const item = await this.prisma.item.update({ where: { id }, data: { active } });
    await this.audit.record({
      tenantId: item.tenantId,
      userId: actorId,
      action: active ? 'item.activated' : 'item.deactivated',
      entity: 'Item',
      entityId: item.id,
    });
    return item;
  }

  async setWarehouseStatus(id: string, active: boolean, actorId?: string, actorTenantId?: string) {
    const existing = await this.prisma.warehouse.findUnique({ where: { id } });
    if (!existing) throw new BadRequestException('Warehouse not found');
    if (actorTenantId && existing.tenantId !== actorTenantId) throw new ForbiddenException('Cannot access another tenant');
    if (!active) {
      const stock = await this.prisma.stockMovement.aggregate({
        where: { tenantId: existing.tenantId, warehouseId: id },
        _sum: { quantity: true },
      });
      const quantity = Number(stock._sum.quantity ?? 0);
      if (Math.abs(quantity) > 0.0005) {
        throw new BadRequestException(`Cannot deactivate warehouse with stock balance ${quantity}`);
      }
    }

    const warehouse = await this.prisma.warehouse.update({ where: { id }, data: { active } });
    await this.audit.record({
      tenantId: warehouse.tenantId,
      userId: actorId,
      action: active ? 'warehouse.activated' : 'warehouse.deactivated',
      entity: 'Warehouse',
      entityId: warehouse.id,
    });
    return warehouse;
  }

  private async ensureActiveItemAndWarehouses(tenantId: string, itemId: string, warehouseIds: string[]) {
    const [item, warehouses] = await Promise.all([
      this.prisma.item.findFirst({ where: { id: itemId, tenantId }, select: { sku: true, name: true, active: true } }),
      this.prisma.warehouse.findMany({
        where: { tenantId, id: { in: Array.from(new Set(warehouseIds)) } },
        select: { id: true, code: true, name: true, active: true },
      }),
    ]);

    if (!item) throw new BadRequestException('Item does not belong to this tenant');
    if (!item.active) throw new BadRequestException(`Item ${item.sku} - ${item.name} is inactive`);

    const warehousesById = new Map(warehouses.map((warehouse) => [warehouse.id, warehouse]));
    for (const warehouseId of warehouseIds) {
      const warehouse = warehousesById.get(warehouseId);
      if (!warehouse) throw new BadRequestException(`Warehouse ${warehouseId} does not belong to this tenant`);
      if (!warehouse.active) throw new BadRequestException(`Warehouse ${warehouse.code} - ${warehouse.name} is inactive`);
    }
  }

  async createStockAdjustment(dto: CreateStockAdjustmentDto, actorId?: string) {
    await this.ensureActiveItemAndWarehouses(dto.tenantId, dto.itemId, [dto.warehouseId]);
    if (dto.quantity < 0) {
      const movements = await this.prisma.stockMovement.findMany({
        where: { tenantId: dto.tenantId, itemId: dto.itemId, warehouseId: dto.warehouseId },
        select: { quantity: true, item: { select: { sku: true, name: true } } },
      });
      const available = movements.reduce((sum, movement) => sum + Number(movement.quantity), 0);
      if (available + dto.quantity < -0.0005) {
        const label = movements[0]?.item ? `${movements[0].item.sku} - ${movements[0].item.name}` : dto.itemId;
        throw new BadRequestException(`Insufficient stock for adjustment. ${label} has ${available} available`);
      }
    }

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

  async createStockTransfer(dto: CreateStockTransferDto, actorId?: string) {
    if (dto.fromWarehouseId === dto.toWarehouseId) {
      throw new BadRequestException('Transfer warehouses must be different');
    }
    if (dto.quantity <= 0) throw new BadRequestException('Transfer quantity must be greater than zero');
    await this.ensureActiveItemAndWarehouses(dto.tenantId, dto.itemId, [dto.fromWarehouseId, dto.toWarehouseId]);

    const movements = await this.prisma.stockMovement.findMany({
      where: { tenantId: dto.tenantId, itemId: dto.itemId, warehouseId: dto.fromWarehouseId },
      select: { quantity: true, item: { select: { sku: true, name: true } }, warehouse: { select: { code: true } } },
    });
    const available = movements.reduce((sum, movement) => sum + Number(movement.quantity), 0);
    if (available < dto.quantity) {
      const label = movements[0]?.item ? `${movements[0].item.sku} - ${movements[0].item.name}` : dto.itemId;
      throw new BadRequestException(`Insufficient stock for transfer. ${label} has ${available} available`);
    }

    const reference = dto.reference || `TRANSFER-${new Date(dto.dateAd).toISOString().slice(0, 10)}`;
    const transfer = await this.prisma.$transaction(async (tx) =>
      tx.stockMovement.createMany({
        data: [
          {
            tenantId: dto.tenantId,
            itemId: dto.itemId,
            warehouseId: dto.fromWarehouseId,
            type: StockMovementType.TRANSFER,
            quantity: new Prisma.Decimal(-dto.quantity),
            dateAd: new Date(dto.dateAd),
            dateBs: dto.dateBs,
            reference,
          },
          {
            tenantId: dto.tenantId,
            itemId: dto.itemId,
            warehouseId: dto.toWarehouseId,
            type: StockMovementType.TRANSFER,
            quantity: new Prisma.Decimal(dto.quantity),
            dateAd: new Date(dto.dateAd),
            dateBs: dto.dateBs,
            reference,
          },
        ],
      }),
    );

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'stock.transferred',
      entity: 'StockMovement',
      metadata: {
        itemId: dto.itemId,
        fromWarehouseId: dto.fromWarehouseId,
        toWarehouseId: dto.toWarehouseId,
        quantity: dto.quantity,
        reference,
      },
    });
    return transfer;
  }

  async stockLedger(tenantId: string, itemId?: string, warehouseId?: string) {
    const movements = await this.prisma.stockMovement.findMany({
      where: { tenantId, ...(itemId ? { itemId } : {}), ...(warehouseId ? { warehouseId } : {}) },
      include: { item: true, warehouse: true },
      orderBy: [{ dateAd: 'asc' }, { id: 'asc' }],
    });

    const balances = new Map<string, number>();
    return movements
      .map((movement) => {
        const key = `${movement.warehouseId}:${movement.itemId}`;
        const balance = (balances.get(key) ?? 0) + Number(movement.quantity);
        balances.set(key, balance);
        return {
          ...movement,
          quantity: Number(movement.quantity),
          balance,
        };
      })
      .reverse()
      .slice(0, 100);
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
