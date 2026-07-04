'use client';

import { Alert, Button, Card, Grid, Group, Loader, NumberInput, Select, SimpleGrid, Stack, Tabs, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { useEffect } from 'react';
import { SubmitHandler, useFormContext } from 'react-hook-form';
import { z } from 'zod';
import { BsAdDatePicker } from '../../components/date/bs-ad-date-picker';
import { FormShell } from '../../components/forms/form-shell';
import { AgGridTable } from '../../components/tables/ag-grid-table';
import { InventoryItem, StockMovement, StockValuationRow, Warehouse, WarehouseStockRow } from '../../lib/api';
import { ApiError, erpFetch } from '../../services/api-client';
import { useErpStore } from '../../stores/use-erp-store';
import { useInventoryDashboard } from './use-inventory-dashboard';

const stockAdjustmentSchema = z.object({
  itemId: z.string().min(1, 'Item is required'),
  warehouseId: z.string().min(1, 'Warehouse is required'),
  quantity: z.coerce.number().refine((value) => value !== 0, 'Quantity cannot be zero'),
  dateAd: z.string().min(1, 'Date is required'),
  reference: z.string().optional(),
});

type StockAdjustmentFormValue = z.infer<typeof stockAdjustmentSchema>;

const itemSchema = z.object({
  sku: z.string().min(1, 'SKU is required'),
  name: z.string().min(1, 'Item name is required'),
  unit: z.string().min(1, 'Unit is required'),
  saleRate: z.coerce.number().min(0),
  purchaseRate: z.coerce.number().min(0),
  vatRate: z.coerce.number().min(0),
});

type ItemFormValue = z.infer<typeof itemSchema>;

const warehouseSchema = z.object({
  code: z.string().min(1, 'Warehouse code is required'),
  name: z.string().min(1, 'Warehouse name is required'),
});

type WarehouseFormValue = z.infer<typeof warehouseSchema>;

const stockTransferSchema = z
  .object({
    itemId: z.string().min(1, 'Item is required'),
    fromWarehouseId: z.string().min(1, 'From warehouse is required'),
    toWarehouseId: z.string().min(1, 'To warehouse is required'),
    quantity: z.coerce.number().min(0.001, 'Quantity must be greater than zero'),
    dateAd: z.string().min(1, 'Date is required'),
    reference: z.string().optional(),
  })
  .refine((values) => values.fromWarehouseId !== values.toWarehouseId, {
    path: ['toWarehouseId'],
    message: 'Transfer warehouses must be different',
  });

type StockTransferFormValue = z.infer<typeof stockTransferSchema>;

const money = (value: string | number) =>
  Number(value).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const todayAd = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

const itemColumnsBase: ColDef<InventoryItem>[] = [
  { field: 'sku', headerName: 'SKU' },
  { field: 'name', headerName: 'Item', minWidth: 220 },
  { field: 'unit', headerName: 'Unit' },
  { field: 'saleRate', headerName: 'Sale Rate', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'purchaseRate', headerName: 'Purchase Rate', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'vatRate', headerName: 'VAT %', type: 'numericColumn' },
  { field: 'active', headerName: 'Active' },
];

const warehouseColumnsBase: ColDef<Warehouse>[] = [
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

function ItemFields() {
  const { register, setValue, watch } = useFormContext<ItemFormValue>();
  const saleRate = watch('saleRate');
  const purchaseRate = watch('purchaseRate');
  const vatRate = watch('vatRate');

  return (
    <Grid>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <TextInput label="SKU" {...register('sku')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <TextInput label="Item name" {...register('name')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <TextInput label="Unit" {...register('unit')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <NumberInput label="Sale rate" min={0} value={saleRate} onChange={(value) => setValue('saleRate', Number(value) || 0, { shouldValidate: true })} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <NumberInput label="Purchase rate" min={0} value={purchaseRate} onChange={(value) => setValue('purchaseRate', Number(value) || 0, { shouldValidate: true })} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <NumberInput label="VAT %" min={0} value={vatRate} onChange={(value) => setValue('vatRate', Number(value) || 0, { shouldValidate: true })} />
      </Grid.Col>
    </Grid>
  );
}

function WarehouseFields() {
  const { register } = useFormContext<WarehouseFormValue>();

  return (
    <Grid>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <TextInput label="Code" {...register('code')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 9 }}>
        <TextInput label="Warehouse name" {...register('name')} />
      </Grid.Col>
    </Grid>
  );
}

function StockAdjustmentFields({ items, warehouses }: { items: InventoryItem[]; warehouses: Warehouse[] }) {
  const { register, setValue, watch } = useFormContext<StockAdjustmentFormValue>();
  const calendarMode = useErpStore((state) => state.company.calendarMode);
  const activeItems = items.filter((item) => item.active);
  const activeWarehouses = warehouses.filter((warehouse) => warehouse.active);
  const itemId = watch('itemId');
  const warehouseId = watch('warehouseId');
  const quantity = watch('quantity');
  const dateAd = watch('dateAd');
  const defaultItemId = activeItems[0]?.id ?? '';
  const defaultWarehouseId = activeWarehouses[0]?.id ?? '';

  useEffect(() => {
    if (defaultItemId && !itemId) setValue('itemId', defaultItemId, { shouldValidate: true });
    if (defaultWarehouseId && !warehouseId) setValue('warehouseId', defaultWarehouseId, { shouldValidate: true });
    if (!dateAd) setValue('dateAd', todayAd(), { shouldValidate: true });
  }, [dateAd, defaultItemId, defaultWarehouseId, itemId, setValue, warehouseId]);

  return (
    <Grid>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <Select
          searchable
          label="Item"
          data={activeItems.map((item) => ({ value: item.id, label: `${item.sku} - ${item.name}` }))}
          value={itemId || defaultItemId || null}
          onChange={(value) => setValue('itemId', value ?? '', { shouldValidate: true })}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <Select
          searchable
          label="Warehouse"
          data={activeWarehouses.map((warehouse) => ({ value: warehouse.id, label: `${warehouse.code} - ${warehouse.name}` }))}
          value={warehouseId || defaultWarehouseId || null}
          onChange={(value) => setValue('warehouseId', value ?? '', { shouldValidate: true })}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <BsAdDatePicker label="Adjustment date" value={dateAd} bsValue="2083-04-01" mode={calendarMode} onChange={(next) => setValue('dateAd', next)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <NumberInput label="Quantity" value={quantity} onChange={(value) => setValue('quantity', Number(value) || 0, { shouldValidate: true })} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 9 }}>
        <TextInput label="Reference" {...register('reference')} />
      </Grid.Col>
    </Grid>
  );
}

function StockTransferFields({ items, warehouses }: { items: InventoryItem[]; warehouses: Warehouse[] }) {
  const { register, setValue, watch } = useFormContext<StockTransferFormValue>();
  const calendarMode = useErpStore((state) => state.company.calendarMode);
  const activeItems = items.filter((item) => item.active);
  const activeWarehouses = warehouses.filter((warehouse) => warehouse.active);
  const itemId = watch('itemId');
  const fromWarehouseId = watch('fromWarehouseId');
  const toWarehouseId = watch('toWarehouseId');
  const quantity = watch('quantity');
  const dateAd = watch('dateAd');
  const defaultItemId = activeItems[0]?.id ?? '';
  const defaultFromWarehouseId = activeWarehouses[0]?.id ?? '';
  const defaultToWarehouseId = activeWarehouses.find((warehouse) => warehouse.id !== defaultFromWarehouseId)?.id ?? '';

  useEffect(() => {
    if (defaultItemId && !itemId) setValue('itemId', defaultItemId, { shouldValidate: true });
    if (defaultFromWarehouseId && !fromWarehouseId) setValue('fromWarehouseId', defaultFromWarehouseId, { shouldValidate: true });
    if (defaultToWarehouseId && !toWarehouseId) setValue('toWarehouseId', defaultToWarehouseId, { shouldValidate: true });
    if (!dateAd) setValue('dateAd', todayAd(), { shouldValidate: true });
  }, [dateAd, defaultFromWarehouseId, defaultItemId, defaultToWarehouseId, fromWarehouseId, itemId, setValue, toWarehouseId]);

  return (
    <Grid>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          searchable
          label="Item"
          data={activeItems.map((item) => ({ value: item.id, label: `${item.sku} - ${item.name}` }))}
          value={itemId || defaultItemId || null}
          onChange={(value) => setValue('itemId', value ?? '', { shouldValidate: true })}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          searchable
          label="From warehouse"
          data={activeWarehouses.map((warehouse) => ({ value: warehouse.id, label: `${warehouse.code} - ${warehouse.name}` }))}
          value={fromWarehouseId || defaultFromWarehouseId || null}
          onChange={(value) => setValue('fromWarehouseId', value ?? '', { shouldValidate: true })}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          searchable
          label="To warehouse"
          data={activeWarehouses.map((warehouse) => ({ value: warehouse.id, label: `${warehouse.code} - ${warehouse.name}` }))}
          value={toWarehouseId || defaultToWarehouseId || null}
          onChange={(value) => setValue('toWarehouseId', value ?? '', { shouldValidate: true })}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <BsAdDatePicker label="Transfer date" value={dateAd} bsValue="2083-04-01" mode={calendarMode} onChange={(next) => setValue('dateAd', next)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <NumberInput label="Quantity" min={0.001} value={quantity} onChange={(value) => setValue('quantity', Number(value) || 0, { shouldValidate: true })} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 9 }}>
        <TextInput label="Reference" {...register('reference')} />
      </Grid.Col>
    </Grid>
  );
}

export function InventoryDashboard() {
  const tenantId = useErpStore((state) => state.company.tenantId);
  const setActiveWorkflow = useErpStore((state) => state.setActiveWorkflow);
  const { data, error, isLoading, refetch } = useInventoryDashboard(tenantId);
  const stockValue = data?.stockValuation.reduce((sum, row) => sum + row.value, 0) ?? 0;
  const activeItems = data?.items.filter((item) => item.active).length ?? 0;
  const activeWarehouses = data?.warehouses.filter((warehouse) => warehouse.active).length ?? 0;
  const reportFileName = (report: string) => `nepal-erp-${report}-${todayAd()}.csv`;
  const itemMutation = useMutation({
    mutationFn: (values: ItemFormValue) =>
      erpFetch('/api/inventory/items', {
        method: 'POST',
        body: JSON.stringify({ ...values, tenantId }),
      }),
    onSuccess: async () => {
      notifications.show({ color: 'teal', title: 'Item created', message: 'Inventory masters refreshed' });
      await refetch();
    },
    onError: (itemError) => {
      const statusPrefix = itemError instanceof ApiError ? `HTTP ${itemError.status}: ` : '';
      notifications.show({
        color: 'red',
        title: 'Unable to create item',
        message: itemError instanceof Error ? `${statusPrefix}${itemError.message}` : 'Item creation failed',
      });
    },
  });
  const warehouseMutation = useMutation({
    mutationFn: (values: WarehouseFormValue) =>
      erpFetch('/api/inventory/warehouses', {
        method: 'POST',
        body: JSON.stringify({ ...values, tenantId }),
      }),
    onSuccess: async () => {
      notifications.show({ color: 'teal', title: 'Warehouse created', message: 'Inventory masters refreshed' });
      await refetch();
    },
    onError: (warehouseError) => {
      const statusPrefix = warehouseError instanceof ApiError ? `HTTP ${warehouseError.status}: ` : '';
      notifications.show({
        color: 'red',
        title: 'Unable to create warehouse',
        message: warehouseError instanceof Error ? `${statusPrefix}${warehouseError.message}` : 'Warehouse creation failed',
      });
    },
  });
  const itemStatusMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      erpFetch(`/api/inventory/items/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`, { method: 'PATCH' }),
    onSuccess: async () => {
      notifications.show({ color: 'teal', title: 'Item updated', message: 'Item status changed' });
      await refetch();
    },
    onError: (itemError) => {
      const statusPrefix = itemError instanceof ApiError ? `HTTP ${itemError.status}: ` : '';
      notifications.show({
        color: 'red',
        title: 'Unable to update item',
        message: itemError instanceof Error ? `${statusPrefix}${itemError.message}` : 'Item update failed',
      });
    },
  });
  const warehouseStatusMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      erpFetch(`/api/inventory/warehouses/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`, { method: 'PATCH' }),
    onSuccess: async () => {
      notifications.show({ color: 'teal', title: 'Warehouse updated', message: 'Warehouse status changed' });
      await refetch();
    },
    onError: (warehouseError) => {
      const statusPrefix = warehouseError instanceof ApiError ? `HTTP ${warehouseError.status}: ` : '';
      notifications.show({
        color: 'red',
        title: 'Unable to update warehouse',
        message: warehouseError instanceof Error ? `${statusPrefix}${warehouseError.message}` : 'Warehouse update failed',
      });
    },
  });
  const adjustmentMutation = useMutation({
    mutationFn: (values: StockAdjustmentFormValue) =>
      erpFetch('/api/inventory/stock-adjustments', {
        method: 'POST',
        body: JSON.stringify({ ...values, tenantId }),
      }),
    onSuccess: async () => {
      notifications.show({ color: 'teal', title: 'Stock adjusted', message: 'Inventory reports refreshed' });
      await refetch();
    },
    onError: (adjustmentError) => {
      const statusPrefix = adjustmentError instanceof ApiError ? `HTTP ${adjustmentError.status}: ` : '';
      notifications.show({
        color: 'red',
        title: 'Unable to adjust stock',
        message: adjustmentError instanceof Error ? `${statusPrefix}${adjustmentError.message}` : 'Stock adjustment failed',
      });
    },
  });
  const onAdjustmentSubmit: SubmitHandler<StockAdjustmentFormValue> = (values) => {
    if (!tenantId) {
      notifications.show({ color: 'yellow', title: 'Company required', message: 'Select a company before adjusting stock.' });
      return;
    }
    adjustmentMutation.mutate(values);
  };
  const onItemSubmit: SubmitHandler<ItemFormValue> = (values) => {
    if (!tenantId) {
      notifications.show({ color: 'yellow', title: 'Company required', message: 'Select a company before creating an item.' });
      return;
    }
    itemMutation.mutate(values);
  };
  const onWarehouseSubmit: SubmitHandler<WarehouseFormValue> = (values) => {
    if (!tenantId) {
      notifications.show({ color: 'yellow', title: 'Company required', message: 'Select a company before creating a warehouse.' });
      return;
    }
    warehouseMutation.mutate(values);
  };
  const transferMutation = useMutation({
    mutationFn: (values: StockTransferFormValue) =>
      erpFetch('/api/inventory/stock-transfers', {
        method: 'POST',
        body: JSON.stringify({ ...values, tenantId }),
      }),
    onSuccess: async () => {
      notifications.show({ color: 'teal', title: 'Stock transferred', message: 'Inventory reports refreshed' });
      await refetch();
    },
    onError: (transferError) => {
      const statusPrefix = transferError instanceof ApiError ? `HTTP ${transferError.status}: ` : '';
      notifications.show({
        color: 'red',
        title: 'Unable to transfer stock',
        message: transferError instanceof Error ? `${statusPrefix}${transferError.message}` : 'Stock transfer failed',
      });
    },
  });
  const onTransferSubmit: SubmitHandler<StockTransferFormValue> = (values) => {
    if (!tenantId) {
      notifications.show({ color: 'yellow', title: 'Company required', message: 'Select a company before transferring stock.' });
      return;
    }
    transferMutation.mutate(values);
  };
  const itemReportColumns: ColDef<InventoryItem>[] = [
    ...itemColumnsBase,
    {
      headerName: 'Action',
      minWidth: 140,
      suppressCsvExport: true,
      cellRenderer: ({ data }: ICellRendererParams<InventoryItem>) =>
        data ? (
          <Button
            size="xs"
            variant="light"
            color={data.active ? 'red' : 'teal'}
            loading={itemStatusMutation.isPending}
            onClick={() => itemStatusMutation.mutate({ id: data.id, active: !data.active })}
          >
            {data.active ? 'Deactivate' : 'Activate'}
          </Button>
        ) : null,
    },
  ];
  const warehouseReportColumns: ColDef<Warehouse>[] = [
    ...warehouseColumnsBase,
    {
      headerName: 'Action',
      minWidth: 140,
      suppressCsvExport: true,
      cellRenderer: ({ data }: ICellRendererParams<Warehouse>) =>
        data ? (
          <Button
            size="xs"
            variant="light"
            color={data.active ? 'red' : 'teal'}
            loading={warehouseStatusMutation.isPending}
            onClick={() => warehouseStatusMutation.mutate({ id: data.id, active: !data.active })}
          >
            {data.active ? 'Deactivate' : 'Activate'}
          </Button>
        ) : null,
    },
  ];

  return (
    <Stack id="inventory" gap="md">
      <Group justify="space-between">
        <div>
          <Title order={2}>Inventory</Title>
          <Text c="dimmed">Items, warehouses, stock movement, valuation, and warehouse stock.</Text>
        </div>
        <Group>
          <Button
            variant="light"
            onClick={() => {
              setActiveWorkflow('inventory-item');
              document.getElementById('item-master-workflow')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            New Item
          </Button>
          <Button
            variant="light"
            onClick={() => {
              setActiveWorkflow('inventory-warehouse');
              document.getElementById('warehouse-master-workflow')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            New Warehouse
          </Button>
          <Button
            variant="light"
            onClick={() => {
              setActiveWorkflow('inventory-adjustment');
              document.getElementById('stock-adjustment-workflow')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            Stock Adjustment
          </Button>
          <Button
            variant="light"
            onClick={() => {
              setActiveWorkflow('inventory-transfer');
              document.getElementById('stock-transfer-workflow')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            Stock Transfer
          </Button>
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

      <div id="item-master-workflow">
        <FormShell
          schema={itemSchema}
          defaultValues={{
            sku: '',
            name: '',
            unit: 'PCS',
            saleRate: 0,
            purchaseRate: 0,
            vatRate: 13,
          }}
          submitLabel={itemMutation.isPending ? 'Creating...' : 'Create Item'}
          isSubmitting={itemMutation.isPending}
          workflowId="inventory-item"
          onSubmit={onItemSubmit}
        >
          <ItemFields />
        </FormShell>
      </div>

      <div id="warehouse-master-workflow">
        <FormShell
          schema={warehouseSchema}
          defaultValues={{
            code: '',
            name: '',
          }}
          submitLabel={warehouseMutation.isPending ? 'Creating...' : 'Create Warehouse'}
          isSubmitting={warehouseMutation.isPending}
          workflowId="inventory-warehouse"
          onSubmit={onWarehouseSubmit}
        >
          <WarehouseFields />
        </FormShell>
      </div>

      <div id="stock-adjustment-workflow">
        <FormShell
          schema={stockAdjustmentSchema}
          defaultValues={{
            itemId: '',
            warehouseId: '',
            quantity: 1,
            dateAd: todayAd(),
            reference: '',
          }}
          submitLabel={adjustmentMutation.isPending ? 'Adjusting...' : 'Post Stock Adjustment'}
          isSubmitting={adjustmentMutation.isPending}
          workflowId="inventory-adjustment"
          onSubmit={onAdjustmentSubmit}
        >
          <StockAdjustmentFields items={data?.items ?? []} warehouses={data?.warehouses ?? []} />
        </FormShell>
      </div>

      <div id="stock-transfer-workflow">
        <FormShell
          schema={stockTransferSchema}
          defaultValues={{
            itemId: '',
            fromWarehouseId: '',
            toWarehouseId: '',
            quantity: 1,
            dateAd: todayAd(),
            reference: '',
          }}
          submitLabel={transferMutation.isPending ? 'Transferring...' : 'Post Stock Transfer'}
          isSubmitting={transferMutation.isPending}
          workflowId="inventory-transfer"
          onSubmit={onTransferSubmit}
        >
          <StockTransferFields items={data?.items ?? []} warehouses={data?.warehouses ?? []} />
        </FormShell>
      </div>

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
            <AgGridTable rows={data?.items ?? []} columns={itemReportColumns} exportFileName={reportFileName('items')} />
          </Tabs.Panel>
          <Tabs.Panel value="warehouses" pt="md">
            <AgGridTable rows={data?.warehouses ?? []} columns={warehouseReportColumns} exportFileName={reportFileName('warehouses')} />
          </Tabs.Panel>
        </Tabs>
      </Card>
    </Stack>
  );
}
