'use client';

import { Alert, Button, Card, Group, Loader, SimpleGrid, Stack, Tabs, Text, Title } from '@mantine/core';
import type { ColDef } from 'ag-grid-community';
import { AgGridTable } from '../../components/tables/ag-grid-table';
import { InventoryItem, StockMovement, StockValuationRow, Warehouse, WarehouseStockRow } from '../../lib/api';
import { useErpStore } from '../../stores/use-erp-store';
import { useInventoryDashboard } from './use-inventory-dashboard';

const money = (value: string | number) =>
  Number(value).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const todayAd = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

const itemColumns: ColDef<InventoryItem>[] = [
  { field: 'sku', headerName: 'SKU' },
  { field: 'name', headerName: 'Item', minWidth: 220 },
  { field: 'unit', headerName: 'Unit' },
  { field: 'saleRate', headerName: 'Sale Rate', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'purchaseRate', headerName: 'Purchase Rate', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'vatRate', headerName: 'VAT %', type: 'numericColumn' },
  { field: 'active', headerName: 'Active' },
];

const warehouseColumns: ColDef<Warehouse>[] = [
  { field: 'code', headerName: 'Code' },
  { field: 'name', headerName: 'Warehouse', minWidth: 220 },
  { field: 'active', headerName: 'Active' },
];

const movementColumns: ColDef<StockMovement>[] = [
  { field: 'dateAd', headerName: 'Date A.D.', valueFormatter: ({ value }) => String(value ?? '').slice(0, 10) },
  { headerName: 'Item', valueGetter: ({ data }) => (data?.item ? `${data.item.sku} - ${data.item.name}` : '-') },
  { headerName: 'Warehouse', valueGetter: ({ data }) => data?.warehouse?.name ?? '-' },
  { field: 'type', headerName: 'Type' },
  { field: 'quantity', headerName: 'Qty', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'balance', headerName: 'Balance', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'reference', headerName: 'Reference' },
];

const valuationColumns: ColDef<StockValuationRow>[] = [
  { field: 'sku', headerName: 'SKU' },
  { field: 'name', headerName: 'Item', minWidth: 220 },
  { field: 'unit', headerName: 'Unit' },
  { field: 'quantity', headerName: 'Qty', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'purchaseRate', headerName: 'Purchase Rate', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'value', headerName: 'Value', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
];

const warehouseStockColumns: ColDef<WarehouseStockRow>[] = [
  { field: 'sku', headerName: 'SKU' },
  { field: 'itemName', headerName: 'Item', minWidth: 220 },
  { field: 'warehouseCode', headerName: 'Warehouse Code' },
  { field: 'warehouseName', headerName: 'Warehouse', minWidth: 180 },
  { field: 'unit', headerName: 'Unit' },
  { field: 'quantity', headerName: 'Qty', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
];

export function InventoryDashboard() {
  const tenantId = useErpStore((state) => state.company.tenantId);
  const { data, error, isLoading, refetch } = useInventoryDashboard(tenantId);
  const stockValue = data?.stockValuation.reduce((sum, row) => sum + row.value, 0) ?? 0;
  const activeItems = data?.items.filter((item) => item.active).length ?? 0;
  const activeWarehouses = data?.warehouses.filter((warehouse) => warehouse.active).length ?? 0;
  const reportFileName = (report: string) => `nepal-erp-${report}-${todayAd()}.csv`;

  return (
    <Stack id="inventory" gap="md">
      <Group justify="space-between">
        <div>
          <Title order={2}>Inventory</Title>
          <Text c="dimmed">Items, warehouses, stock movement, valuation, and warehouse stock.</Text>
        </div>
        <Group>
          <Button variant="light">Stock Adjustment</Button>
          <Button onClick={() => refetch()}>Refresh</Button>
        </Group>
      </Group>

      {!tenantId ? <Alert color="yellow">Select or load a company before viewing inventory data.</Alert> : null}
      {error ? (
        <Alert color="red" title="Unable to load inventory data">
          {error instanceof Error ? error.message : 'Inventory request failed'}
        </Alert>
      ) : null}

      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <Card withBorder radius="md">
          <Text c="dimmed">Active Items</Text>
          <Title order={3}>{activeItems}</Title>
        </Card>
        <Card withBorder radius="md">
          <Text c="dimmed">Active Warehouses</Text>
          <Title order={3}>{activeWarehouses}</Title>
        </Card>
        <Card withBorder radius="md">
          <Text c="dimmed">Stock Value</Text>
          <Title order={3}>NPR {money(stockValue)}</Title>
        </Card>
      </SimpleGrid>

      <Card withBorder radius="md">
        <Group justify="space-between" mb="md">
          <div>
            <Title order={3}>Inventory Reports</Title>
            <Text size="sm" c="dimmed">AG Grid tables for stock reports and inventory movement.</Text>
          </div>
          {isLoading ? <Loader size="sm" /> : null}
        </Group>

        <Tabs defaultValue="stock-report">
          <Tabs.List>
            <Tabs.Tab value="stock-report">Stock Report</Tabs.Tab>
            <Tabs.Tab value="movement">Inventory Movement</Tabs.Tab>
            <Tabs.Tab value="valuation">Stock Valuation</Tabs.Tab>
            <Tabs.Tab value="items">Items</Tabs.Tab>
            <Tabs.Tab value="warehouses">Warehouses</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="stock-report" pt="md">
            <AgGridTable rows={data?.warehouseStock ?? []} columns={warehouseStockColumns} exportFileName={reportFileName('stock-report')} />
          </Tabs.Panel>
          <Tabs.Panel value="movement" pt="md">
            <AgGridTable rows={data?.stockMovements ?? []} columns={movementColumns} exportFileName={reportFileName('inventory-movement')} />
          </Tabs.Panel>
          <Tabs.Panel value="valuation" pt="md">
            <AgGridTable rows={data?.stockValuation ?? []} columns={valuationColumns} exportFileName={reportFileName('stock-valuation')} />
          </Tabs.Panel>
          <Tabs.Panel value="items" pt="md">
            <AgGridTable rows={data?.items ?? []} columns={itemColumns} exportFileName={reportFileName('items')} />
          </Tabs.Panel>
          <Tabs.Panel value="warehouses" pt="md">
            <AgGridTable rows={data?.warehouses ?? []} columns={warehouseColumns} exportFileName={reportFileName('warehouses')} />
          </Tabs.Panel>
        </Tabs>
      </Card>
    </Stack>
  );
}
