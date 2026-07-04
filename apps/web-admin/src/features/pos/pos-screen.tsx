'use client';

import { Alert, Badge, Button, Card, Grid, Group, Loader, NumberInput, Select, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { useEffect, useMemo, useState } from 'react';
import { AgGridTable } from '../../components/tables/ag-grid-table';
import { InventoryItem, PosTerminal } from '../../lib/api';
import { ApiError } from '../../services/api-client';
import { useErpStore } from '../../stores/use-erp-store';
import { useInventoryDashboard } from '../inventory/use-inventory-dashboard';
import { usePosDashboard, useRegisterPosTerminal, useSetPosTerminalStatus } from './use-pos-dashboard';

interface CartLine {
  itemId: string;
  sku: string;
  name: string;
  quantity: number;
  rate: number;
  vatRate: number;
  taxable: number;
  vatAmount: number;
  total: number;
}

const money = (value: string | number) =>
  Number(value).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function PosScreen() {
  const tenantId = useErpStore((state) => state.company.tenantId);
  const { data: terminals, error, isLoading, refetch } = usePosDashboard(tenantId);
  const { data: inventory, isLoading: inventoryLoading } = useInventoryDashboard(tenantId);
  const registerTerminal = useRegisterPosTerminal(tenantId);
  const terminalStatusMutation = useSetPosTerminalStatus(tenantId);
  const {
    error: terminalStatusError,
    isError: terminalStatusIsError,
    isSuccess: terminalStatusIsSuccess,
    reset: resetTerminalStatus,
  } = terminalStatusMutation;
  const [terminalId, setTerminalId] = useState('WEB-POS-01');
  const [itemId, setItemId] = useState('');
  const [barcode, setBarcode] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [cartRows, setCartRows] = useState<CartLine[]>([]);
  const activeItems = useMemo(() => inventory?.items.filter((item) => item.active) ?? [], [inventory?.items]);
  const selectedItem = activeItems.find((item) => item.id === itemId) ?? activeItems.find((item) => item.sku.toLowerCase() === barcode.trim().toLowerCase());
  const subtotal = useMemo(() => cartRows.reduce((sum, row) => sum + row.taxable, 0), [cartRows]);
  const vatTotal = useMemo(() => cartRows.reduce((sum, row) => sum + row.vatAmount, 0), [cartRows]);
  const grandTotal = useMemo(() => cartRows.reduce((sum, row) => sum + row.total, 0), [cartRows]);
  const activeTerminals = terminals?.filter((terminal) => terminal.active).length ?? 0;
  const terminalColumns: ColDef<PosTerminal>[] = [
    { field: 'terminalId', headerName: 'Terminal ID', minWidth: 220 },
    { field: 'active', headerName: 'Active' },
    { field: 'lastSeenAt', headerName: 'Last Seen', valueFormatter: ({ value }) => String(value ?? '').slice(0, 19).replace('T', ' ') },
    { field: 'updatedAt', headerName: 'Updated', valueFormatter: ({ value }) => String(value ?? '').slice(0, 19).replace('T', ' ') },
    {
      headerName: 'Action',
      minWidth: 140,
      suppressCsvExport: true,
      cellRenderer: ({ data }: ICellRendererParams<PosTerminal>) =>
        data ? (
          <Button
            size="xs"
            variant="light"
            color={data.active ? 'red' : 'teal'}
            loading={terminalStatusMutation.isPending}
            onClick={() => terminalStatusMutation.mutate({ id: data.id, active: !data.active })}
          >
            {data.active ? 'Deactivate' : 'Activate'}
          </Button>
        ) : null,
    },
  ];
  const cartColumns: ColDef<CartLine>[] = [
    { field: 'sku', headerName: 'SKU' },
    { field: 'name', headerName: 'Item', minWidth: 180 },
    { field: 'quantity', headerName: 'Qty', type: 'numericColumn' },
    { field: 'rate', headerName: 'Rate', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
    { field: 'vatAmount', headerName: 'VAT', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
    { field: 'total', headerName: 'Total', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
    {
      headerName: 'Action',
      minWidth: 110,
      suppressCsvExport: true,
      cellRenderer: ({ data }: ICellRendererParams<CartLine>) =>
        data ? (
          <Button size="xs" color="red" variant="light" onClick={() => setCartRows((rows) => rows.filter((row) => row.itemId !== data.itemId))}>
            Remove
          </Button>
        ) : null,
    },
  ];

  const addItem = (item?: InventoryItem) => {
    const nextItem = item ?? selectedItem;
    const nextQuantity = Number(quantity) || 0;
    if (!nextItem) {
      notifications.show({ color: 'yellow', title: 'Item required', message: 'Select or scan an active item.' });
      return;
    }
    if (nextQuantity <= 0) {
      notifications.show({ color: 'yellow', title: 'Quantity required', message: 'Enter a quantity greater than zero.' });
      return;
    }

    const rate = Number(nextItem.saleRate) || 0;
    const vatRate = Number(nextItem.vatRate) || 0;
    setCartRows((rows) => {
      const existing = rows.find((row) => row.itemId === nextItem.id);
      const nextQty = (existing?.quantity ?? 0) + nextQuantity;
      const taxable = nextQty * rate;
      const vatAmount = (taxable * vatRate) / 100;
      const nextLine: CartLine = {
        itemId: nextItem.id,
        sku: nextItem.sku,
        name: nextItem.name,
        quantity: nextQty,
        rate,
        vatRate,
        taxable,
        vatAmount,
        total: taxable + vatAmount,
      };
      return existing ? rows.map((row) => (row.itemId === nextItem.id ? nextLine : row)) : [...rows, nextLine];
    });
    setItemId('');
    setBarcode('');
    setQuantity(1);
  };

  const syncTerminal = async () => {
    try {
      await registerTerminal.mutateAsync(terminalId.trim() || 'WEB-POS-01');
      notifications.show({ color: 'teal', title: 'POS sync complete', message: 'Terminal registered with server' });
    } catch (syncError) {
      notifications.show({
        color: 'red',
        title: 'POS sync failed',
        message: syncError instanceof Error ? syncError.message : 'Unable to register terminal',
      });
    }
  };

  useEffect(() => {
    if (terminalStatusIsSuccess) {
      notifications.show({ color: 'teal', title: 'POS terminal updated', message: 'Terminal status changed' });
      resetTerminalStatus();
      return;
    }
    if (!terminalStatusIsError) return;
    const statusPrefix = terminalStatusError instanceof ApiError ? `HTTP ${terminalStatusError.status}: ` : '';
    notifications.show({
      color: 'red',
      title: 'POS terminal update failed',
      message: terminalStatusError instanceof Error ? `${statusPrefix}${terminalStatusError.message}` : 'Unable to update terminal',
    });
    resetTerminalStatus();
  }, [resetTerminalStatus, terminalStatusError, terminalStatusIsError, terminalStatusIsSuccess]);

  return (
    <Stack id="pos" gap="md">
      <Group justify="space-between">
        <div>
          <Title order={2}>POS</Title>
          <Text c="dimmed">Offline-first counter screen with keyboard workflow and sync-ready local database.</Text>
        </div>
        <Group>
          <Badge color={activeTerminals > 0 ? 'teal' : 'gray'} size="lg">
            {activeTerminals} Active Terminal{activeTerminals === 1 ? '' : 's'}
          </Badge>
          <Button variant="light" onClick={() => refetch()}>Refresh</Button>
        </Group>
      </Group>

      {!tenantId ? <Alert color="yellow">Select or load a company before using POS.</Alert> : null}
      {error ? (
        <Alert color="red" title="Unable to load POS terminals">
          {error instanceof Error ? error.message : 'POS terminal request failed'}
        </Alert>
      ) : null}

      <Grid>
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Card withBorder radius="md">
            <Group mb="md" grow>
              <Select
                searchable
                label="Item"
                placeholder={inventoryLoading ? 'Loading items...' : 'Search item'}
                data={activeItems.map((item) => ({ value: item.id, label: `${item.sku} - ${item.name}` }))}
                value={itemId || null}
                onChange={(value) => setItemId(value ?? '')}
              />
              <TextInput
                label="Barcode / SKU"
                placeholder="Scan or type SKU"
                value={barcode}
                onChange={(event) => setBarcode(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') addItem();
                }}
              />
              <NumberInput label="Qty" min={1} value={quantity} onChange={(value) => setQuantity(Number(value) || 1)} />
              <Button mt={24} onClick={() => addItem()}>Add Item</Button>
            </Group>
            <AgGridTable rows={cartRows} columns={cartColumns} height={320} />
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack>
            <Card withBorder radius="md">
              <Text c="dimmed">Taxable</Text>
              <Title order={4}>NPR {money(subtotal)}</Title>
              <Text c="dimmed" mt="sm">VAT</Text>
              <Title order={4}>NPR {money(vatTotal)}</Title>
              <Text c="dimmed">Grand Total</Text>
              <Title order={1}>NPR {money(grandTotal)}</Title>
            </Card>
            <Card withBorder radius="md">
              <Stack>
                <TextInput label="Terminal ID" value={terminalId} onChange={(event) => setTerminalId(event.currentTarget.value)} />
                <Button loading={registerTerminal.isPending} disabled={!tenantId} onClick={syncTerminal}>
                  Register / Sync Terminal
                </Button>
              </Stack>
            </Card>
            <SimpleGrid cols={2}>
              <Button size="lg" disabled={!cartRows.length}>F8 Sales</Button>
              <Button size="lg" variant="light">F5 Payment</Button>
              <Button size="lg" variant="light">F6 Receipt</Button>
              <Button size="lg" color="red" variant="light" onClick={() => setCartRows([])}>Esc Cancel</Button>
            </SimpleGrid>
          </Stack>
        </Grid.Col>
      </Grid>

      <Card withBorder radius="md">
        <Group justify="space-between" mb="md">
          <div>
            <Title order={3}>POS Terminals</Title>
            <Text size="sm" c="dimmed">Registered terminals and last sync heartbeat.</Text>
          </div>
          {isLoading ? <Loader size="sm" /> : null}
        </Group>
        <AgGridTable rows={terminals ?? []} columns={terminalColumns} height={300} />
      </Card>
    </Stack>
  );
}
