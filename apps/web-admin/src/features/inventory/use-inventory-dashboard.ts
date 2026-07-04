'use client';

import { useQuery } from '@tanstack/react-query';
import { InventoryItem, StockMovement, StockValuationRow, Warehouse, WarehouseStockRow } from '../../lib/api';
import { erpFetch } from '../../services/api-client';

export interface InventoryDashboardData {
  items: InventoryItem[];
  warehouses: Warehouse[];
  stockMovements: StockMovement[];
  stockValuation: StockValuationRow[];
  warehouseStock: WarehouseStockRow[];
}

function tenantQuery(tenantId: string) {
  return `tenantId=${encodeURIComponent(tenantId)}`;
}

export function useInventoryDashboard(tenantId: string) {
  return useQuery({
    queryKey: ['inventory-dashboard', tenantId],
    enabled: Boolean(tenantId),
    queryFn: async (): Promise<InventoryDashboardData> => {
      const [items, warehouses, stockMovements, stockValuation, warehouseStock] = await Promise.all([
        erpFetch<InventoryItem[]>(`/api/inventory/items?${tenantQuery(tenantId)}`),
        erpFetch<Warehouse[]>(`/api/inventory/warehouses?${tenantQuery(tenantId)}`),
        erpFetch<StockMovement[]>(`/api/inventory/stock-ledger?${tenantQuery(tenantId)}`),
        erpFetch<StockValuationRow[]>(`/api/inventory/stock-valuation?${tenantQuery(tenantId)}`),
        erpFetch<WarehouseStockRow[]>(`/api/inventory/warehouse-stock?${tenantQuery(tenantId)}`),
      ]);

      return { items, warehouses, stockMovements, stockValuation, warehouseStock };
    },
  });
}
