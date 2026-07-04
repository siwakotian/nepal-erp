'use client';

import { Alert, Badge, Button, Card, Grid, Group, Loader, NumberInput, Select, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { useEffect, useMemo, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { AgGridTable } from '../../components/tables/ag-grid-table';
import { ChartAccount, InventoryItem, PosTerminal } from '../../lib/api';
import { ApiError, erpFetch } from '../../services/api-client';
import { useErpStore } from '../../stores/use-erp-store';
import { useAccountingDashboard } from '../accounting/use-accounting-dashboard';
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

const todayAd = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

const nextDocumentNumber = (prefix: string, existingNumbers: string[]) => {
  const max = existingNumbers.reduce((highest, value) => {
    if (!value.startsWith(prefix)) return highest;
    const sequence = Number(value.slice(prefix.length).replace(/\D/g, ''));
    return Number.isFinite(sequence) ? Math.max(highest, sequence) : highest;
  }, 0);
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
};

const findAccountId = (accounts: ChartAccount[], terms: string[], fallbackIndex = 0) =>
  accounts.find((account) => {
    const label = `${account.code} ${account.name}`.toLowerCase();
    return terms.some((term) => label.includes(term));
  })?.id ??
  accounts[fallbackIndex]?.id ??
  '';

export function PosScreen() {
  const tenantId = useErpStore((state) => state.company.tenantId);
  const fiscalYearId = useErpStore((state) => state.company.fiscalYearId);
  const { data: terminals, error, isLoading, refetch } = usePosDashboard(tenantId);
  const { data: inventory, isLoading: inventoryLoading } = useInventoryDashboard(tenantId);
  const { data: accounting, refetch: refetchAccounting } = useAccountingDashboard(tenantId, fiscalYearId);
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
  const [customerId, setCustomerId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [cashAccountId, setCashAccountId] = useState('');
  const [barcode, setBarcode] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [paidAmount, setPaidAmount] = useState(0);
  const [cartRows, setCartRows] = useState<CartLine[]>([]);
  const activeItems = useMemo(() => inventory?.items.filter((item) => item.active) ?? [], [inventory?.items]);
  const activeWarehouses = useMemo(() => inventory?.warehouses.filter((warehouse) => warehouse.active) ?? [], [inventory?.warehouses]);
  const customers = accounting?.customers ?? [];
  const activeAccounts = accounting?.accounts.filter((account) => account.active) ?? [];
  const assetAccounts = activeAccounts.filter((account) => account.type === 'ASSET');
  const incomeAccounts = activeAccounts.filter((account) => account.type === 'INCOME');
  const liabilityAccounts = activeAccounts.filter((account) => account.type === 'LIABILITY');
  const cashAccounts = assetAccounts.filter((account) => {
    const label = `${account.code} ${account.name}`.toLowerCase();
    return ['cash', 'bank', 'wallet'].some((term) => label.includes(term));
  });
  const defaultCustomerId = customers[0]?.id ?? '';
  const defaultWarehouseId = activeWarehouses[0]?.id ?? '';
  const receivableAccountId = findAccountId(assetAccounts, ['receivable', 'customer', 'debtor']);
  const defaultCashAccountId = findAccountId(cashAccounts.length ? cashAccounts : assetAccounts, ['cash', 'bank', 'wallet']);
  const salesAccountId = findAccountId(incomeAccounts, ['sales', 'revenue']);
  const vatPayableAccountId = findAccountId(liabilityAccounts, ['vat', 'tax']);
  const posInvoiceNo = nextDocumentNumber('POS-', accounting?.salesInvoices.map((invoice) => invoice.invoiceNo) ?? []);
  const posReceiptNo = nextDocumentNumber('POS-RCPT-', accounting?.receipts.map((receipt) => receipt.voucherNo) ?? []);
  const selectedItem = activeItems.find((item) => item.id === itemId) ?? activeItems.find((item) => item.sku.toLowerCase() === barcode.trim().toLowerCase());
  const subtotal = useMemo(() => cartRows.reduce((sum, row) => sum + row.taxable, 0), [cartRows]);
  const vatTotal = useMemo(() => cartRows.reduce((sum, row) => sum + row.vatAmount, 0), [cartRows]);
  const grandTotal = useMemo(() => cartRows.reduce((sum, row) => sum + row.total, 0), [cartRows]);
  const receiptAmount = Math.min(Math.max(Number(paidAmount) || 0, 0), grandTotal);
  const changeDue = Math.max((Number(paidAmount) || 0) - grandTotal, 0);
  const balanceDue = Math.max(grandTotal - (Number(paidAmount) || 0), 0);
  const activeTerminals = terminals?.filter((terminal) => terminal.active).length ?? 0;
  const saleMutation = useMutation({
    mutationFn: async () => {
      const invoice = await erpFetch('/api/accounting/sales-invoices', {
        method: 'POST',
        body: JSON.stringify({
          tenantId,
          fiscalYearId,
          customerId: customerId || defaultCustomerId,
          invoiceNo: posInvoiceNo,
          dateAd: todayAd(),
          warehouseId: warehouseId || defaultWarehouseId,
          receivableAccountId,
          salesAccountId,
          vatPayableAccountId,
          items: cartRows.map((row) => ({
            itemId: row.itemId,
            quantity: row.quantity,
            rate: row.rate,
            vatRate: row.vatRate,
          })),
        }),
      });

      if (receiptAmount > 0) {
        await erpFetch('/api/accounting/receipts', {
          method: 'POST',
          body: JSON.stringify({
            tenantId,
            fiscalYearId,
            voucherNo: posReceiptNo,
            dateAd: todayAd(),
            amount: receiptAmount,
            cashAccountId: cashAccountId || defaultCashAccountId,
            receivableAccountId,
            narration: `POS receipt for ${posInvoiceNo}`,
          }),
        });
      }

      return { invoice, receiptPosted: receiptAmount > 0 };
    },
    onSuccess: async ({ receiptPosted }) => {
      notifications.show({
        color: 'teal',
        title: 'POS sale posted',
        message: receiptPosted ? `${posInvoiceNo} saved with receipt ${posReceiptNo}` : `${posInvoiceNo} saved on credit`,
      });
      setCartRows([]);
      setPaidAmount(0);
      await Promise.all([refetchAccounting(), refetch()]);
    },
    onError: (saleError) => {
      const statusPrefix = saleError instanceof ApiError ? `HTTP ${saleError.status}: ` : '';
      notifications.show({
        color: 'red',
        title: 'Unable to post POS sale',
        message: saleError instanceof Error ? `${statusPrefix}${saleError.message}` : 'POS sale failed',
      });
    },
  });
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

  const postSale = () => {
    if (saleMutation.isPending) return;
    if (!tenantId || !fiscalYearId) {
      notifications.show({ color: 'yellow', title: 'Company context required', message: 'Select a company and fiscal year before posting POS sale.' });
      return;
    }
    if (!cartRows.length) {
      notifications.show({ color: 'yellow', title: 'Empty cart', message: 'Add at least one item before posting sale.' });
      return;
    }
    if (!(customerId || defaultCustomerId)) {
      notifications.show({ color: 'yellow', title: 'Customer required', message: 'Create or select a customer before posting POS sale.' });
      return;
    }
    if (!(warehouseId || defaultWarehouseId)) {
      notifications.show({ color: 'yellow', title: 'Warehouse required', message: 'Create or select a warehouse before posting POS sale.' });
      return;
    }
    if (!receivableAccountId || !salesAccountId || !vatPayableAccountId) {
      notifications.show({ color: 'yellow', title: 'Accounts required', message: 'Create cash/receivable, sales, and VAT payable accounts before posting POS sale.' });
      return;
    }
    if (receiptAmount > 0 && !(cashAccountId || defaultCashAccountId)) {
      notifications.show({ color: 'yellow', title: 'Cash account required', message: 'Select a cash or bank account before receiving payment.' });
      return;
    }
    saleMutation.mutate();
  };

  const acceptExactCash = () => setPaidAmount(Number(grandTotal.toFixed(2)));

  useHotkeys('f5', (event) => {
    event.preventDefault();
    acceptExactCash();
  });

  useHotkeys('f6', (event) => {
    event.preventDefault();
    postSale();
  });

  useHotkeys('f8', (event) => {
    event.preventDefault();
    postSale();
  });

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

  useEffect(() => {
    if (defaultCustomerId && !customerId) setCustomerId(defaultCustomerId);
    if (defaultWarehouseId && !warehouseId) setWarehouseId(defaultWarehouseId);
    if (defaultCashAccountId && !cashAccountId) setCashAccountId(defaultCashAccountId);
  }, [cashAccountId, customerId, defaultCashAccountId, defaultCustomerId, defaultWarehouseId, warehouseId]);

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
                label="Customer"
                data={customers.map((customer) => ({ value: customer.id, label: customer.name }))}
                value={customerId || defaultCustomerId || null}
                onChange={(value) => setCustomerId(value ?? '')}
              />
              <Select
                searchable
                label="Warehouse"
                data={activeWarehouses.map((warehouse) => ({ value: warehouse.id, label: `${warehouse.code} - ${warehouse.name}` }))}
                value={warehouseId || defaultWarehouseId || null}
                onChange={(value) => setWarehouseId(value ?? '')}
              />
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
              <Stack mt="md" gap="xs">
                <Select
                  searchable
                  label="Cash / Bank A/C"
                  data={(cashAccounts.length ? cashAccounts : assetAccounts).map((account) => ({
                    value: account.id,
                    label: `${account.code} - ${account.name}`,
                  }))}
                  value={cashAccountId || defaultCashAccountId || null}
                  onChange={(value) => setCashAccountId(value ?? '')}
                />
                <NumberInput label="Paid amount" min={0} value={paidAmount} onChange={(value) => setPaidAmount(Number(value) || 0)} />
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">Receipt</Text>
                  <Text size="sm" fw={700}>NPR {money(receiptAmount)}</Text>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">Change</Text>
                  <Text size="sm" fw={700} c={changeDue > 0 ? 'teal' : undefined}>NPR {money(changeDue)}</Text>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">Balance</Text>
                  <Text size="sm" fw={700} c={balanceDue > 0 ? 'red' : 'teal'}>NPR {money(balanceDue)}</Text>
                </Group>
              </Stack>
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
              <Button size="lg" loading={saleMutation.isPending} disabled={!cartRows.length} onClick={postSale}>F8 Sales</Button>
              <Button size="lg" variant="light" disabled={!cartRows.length} onClick={acceptExactCash}>F5 Cash</Button>
              <Button size="lg" variant="light" loading={saleMutation.isPending} disabled={!cartRows.length} onClick={postSale}>F6 Receipt</Button>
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
