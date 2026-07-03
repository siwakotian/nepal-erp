import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireModule } from '../../common/decorators/module-key.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { LicenseGuard } from '../../common/guards/license.guard';
import { ModuleEnabledGuard } from '../../common/guards/module-enabled.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { resolveTenantScope, scopeTenantDto, tenantScopeForIdAction } from '../../common/utils/tenant-scope';
import { CreateItemDto } from './dto/create-item.dto';
import { CreateStockAdjustmentDto } from './dto/create-stock-adjustment.dto';
import { CreateStockTransferDto } from './dto/create-stock-transfer.dto';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { InventoryService } from './inventory.service';

@RequireModule('inventory')
@UseGuards(AuthGuard('jwt'), LicenseGuard, ModuleEnabledGuard, PermissionsGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('items')
  @Permissions('inventory.reports.read')
  items(@Query('tenantId') tenantId: string, @CurrentUser() user: RequestUser) {
    return this.inventory.items(resolveTenantScope(user, tenantId));
  }

  @Get('warehouses')
  @Permissions('inventory.reports.read')
  warehouses(@Query('tenantId') tenantId: string, @CurrentUser() user: RequestUser) {
    return this.inventory.warehouses(resolveTenantScope(user, tenantId));
  }

  @Post('items')
  @Permissions('inventory.items.create')
  createItem(@Body() dto: CreateItemDto, @CurrentUser() user: RequestUser) {
    return this.inventory.createItem(scopeTenantDto(user, dto), user.sub);
  }

  @Patch('items/:id/activate')
  @Permissions('inventory.items.create')
  activateItem(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.inventory.setItemStatus(id, true, user.sub, tenantScopeForIdAction(user));
  }

  @Patch('items/:id/deactivate')
  @Permissions('inventory.items.create')
  deactivateItem(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.inventory.setItemStatus(id, false, user.sub, tenantScopeForIdAction(user));
  }

  @Post('warehouses')
  @Permissions('inventory.warehouses.create')
  createWarehouse(@Body() dto: CreateWarehouseDto, @CurrentUser() user: RequestUser) {
    return this.inventory.createWarehouse(scopeTenantDto(user, dto), user.sub);
  }

  @Patch('warehouses/:id/activate')
  @Permissions('inventory.warehouses.create')
  activateWarehouse(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.inventory.setWarehouseStatus(id, true, user.sub, tenantScopeForIdAction(user));
  }

  @Patch('warehouses/:id/deactivate')
  @Permissions('inventory.warehouses.create')
  deactivateWarehouse(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.inventory.setWarehouseStatus(id, false, user.sub, tenantScopeForIdAction(user));
  }

  @Post('stock-adjustments')
  @Permissions('inventory.stock.adjust')
  createStockAdjustment(@Body() dto: CreateStockAdjustmentDto, @CurrentUser() user: RequestUser) {
    return this.inventory.createStockAdjustment(scopeTenantDto(user, dto), user.sub);
  }

  @Post('stock-transfers')
  @Permissions('inventory.stock.adjust')
  createStockTransfer(@Body() dto: CreateStockTransferDto, @CurrentUser() user: RequestUser) {
    return this.inventory.createStockTransfer(scopeTenantDto(user, dto), user.sub);
  }

  @Get('stock-ledger')
  @Permissions('inventory.reports.read')
  stockLedger(
    @Query('tenantId') tenantId: string,
    @CurrentUser() user: RequestUser,
    @Query('itemId') itemId?: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return this.inventory.stockLedger(resolveTenantScope(user, tenantId), itemId, warehouseId);
  }

  @Get('stock-valuation')
  @Permissions('inventory.reports.read')
  stockValuation(@Query('tenantId') tenantId: string, @CurrentUser() user: RequestUser) {
    return this.inventory.stockValuation(resolveTenantScope(user, tenantId));
  }

  @Get('warehouse-stock')
  @Permissions('inventory.reports.read')
  warehouseStock(@Query('tenantId') tenantId: string, @CurrentUser() user: RequestUser) {
    return this.inventory.warehouseStock(resolveTenantScope(user, tenantId));
  }
}
