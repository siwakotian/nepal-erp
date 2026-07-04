'use client';

import { Alert, Badge, Button, Card, Grid, Group, Loader, NumberInput, Select, SimpleGrid, Stack, Switch, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { useEffect, useMemo, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { AgGridTable } from '../../components/tables/ag-grid-table';
import { ChartAccount, InventoryItem, Party, PosTerminal, SalesInvoice, WarehouseStockRow } from '../../lib/api';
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

interface LastReceipt {
  invoiceNo: string;
  receiptNo?: string;
  dateAd: string;
  customerName: string;
  terminalId: string;
  lines: CartLine[];
  subtotal: number;
  vatTotal: number;
  grandTotal: number;
  paidAmount: number;
  receiptAmount: number;
  changeDue: number;
  balanceDue: number;
}

interface HeldCart {
  id: string;
  label: string;
  customerId: string;
  warehouseId: string;
  cashAccountId: string;
  paidAmount: number;
  lines: CartLine[];
  total: number;
  heldAt: string;
}

interface PosPreferences {
  terminalId?: string;
  warehouseId?: string;
  cashAccountId?: string;
  showInStockOnly?: boolean;
  showLowStockOnly?: boolean;
}

const HELD_CARTS_KEY = 'nepal-erp-pos-held-carts';
const POS_PREFERENCES_KEY = 'nepal-erp-pos-preferences';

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

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const recalculateCartLine = (line: CartLine, quantity: number): CartLine => {
  const nextQuantity = Math.max(quantity, 0);
  const taxable = nextQuantity * line.rate;
  const vatAmount = (taxable * line.vatRate) / 100;
  return {
    ...line,
    quantity: nextQuantity,
    taxable,
    vatAmount,
    total: taxable + vatAmount,
  };
};

const posBillColumns: ColDef<SalesInvoice>[] = [
  { field: 'invoiceNo', headerName: 'Invoice', minWidth: 140 },
  { headerName: 'Customer', minWidth: 180, valueGetter: ({ data }) => data?.customer?.name ?? '-' },
  { field: 'dateAd', headerName: 'Date', valueFormatter: ({ value }) => String(value ?? '').slice(0, 10) },
  { field: 'subtotal', headerName: 'Taxable', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'vatAmount', headerName: 'VAT', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'total', headerName: 'Total', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'status', headerName: 'Status' },
];

const warehouseStockColumns: ColDef<WarehouseStockRow>[] = [
  { field: 'sku', headerName: 'SKU', minWidth: 120 },
  { field: 'itemName', headerName: 'Item', minWidth: 220 },
  { field: 'unit', headerName: 'Unit', maxWidth: 110 },
  { field: 'quantity', headerName: 'Available', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  {
    headerName: 'Status',
    valueGetter: ({ data }) => {
      const quantityValue = Number(data?.quantity ?? 0);
      if (quantityValue <= 0) return 'Out';
      if (quantityValue <= 5) return 'Low';
      return 'Ready';
    },
  },
];

export function PosScreen() {
  const tenantId = useErpStore((state) => state.company.tenantId);
  const fiscalYearId = useErpStore((state) => state.company.fiscalYearId);
  const { data: terminals, error, isLoading, refetch } = usePosDashboard(tenantId);
  const { data: inventory, isLoading: inventoryLoading, refetch: refetchInventory } = useInventoryDashboard(tenantId);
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
  const [lastReceipt, setLastReceipt] = useState<LastReceipt | null>(null);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [selectedHeldCartId, setSelectedHeldCartId] = useState('');
  const [selectedPosBillId, setSelectedPosBillId] = useState('');
  const [showInStockOnly, setShowInStockOnly] = useState(true);
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerPan, setNewCustomerPan] = useState('');
  const [newItemSku, setNewItemSku] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemUnit, setNewItemUnit] = useState('PCS');
  const [newItemSaleRate, setNewItemSaleRate] = useState(0);
  const [newItemVatRate, setNewItemVatRate] = useState(13);
  const activeItems = useMemo(() => inventory?.items.filter((item) => item.active) ?? [], [inventory?.items]);
  const existingQuickItem = activeItems.find((item) => item.sku.toLowerCase() === newItemSku.trim().toLowerCase());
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
  const customerOptions = customers.map((customer) => ({
    value: customer.id,
    label: [customer.name, customer.phone, customer.panVatNo].filter(Boolean).join(' - '),
  }));
  const defaultCustomerId = customers[0]?.id ?? '';
  const selectedCustomerName = customers.find((customer) => customer.id === (customerId || defaultCustomerId))?.name ?? 'Walk-in Customer';
  const defaultWarehouseId = activeWarehouses[0]?.id ?? '';
  const selectedWarehouseId = warehouseId || defaultWarehouseId;
  const selectedWarehouseName = activeWarehouses.find((warehouse) => warehouse.id === selectedWarehouseId)?.name ?? 'Selected warehouse';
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
  const currentDateAd = todayAd();
  const todayPosInvoices = useMemo(
    () =>
      accounting?.salesInvoices.filter(
        (invoice) => invoice.invoiceNo.startsWith('POS-') && String(invoice.dateAd).slice(0, 10) === currentDateAd,
      ) ?? [],
    [accounting?.salesInvoices, currentDateAd],
  );
  const todayPosReceipts = useMemo(
    () =>
      accounting?.receipts.filter(
        (receipt) => receipt.voucherNo.startsWith('POS-RCPT-') && String(receipt.dateAd).slice(0, 10) === currentDateAd,
      ) ?? [],
    [accounting?.receipts, currentDateAd],
  );
  const todaySalesTotal = todayPosInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0);
  const todayReceiptTotal = todayPosReceipts.reduce((sum, receipt) => sum + Number(receipt.amount), 0);
  const todayCreditTotal = Math.max(todaySalesTotal - todayReceiptTotal, 0);
  const selectedPosBill = todayPosInvoices.find((invoice) => invoice.id === selectedPosBillId);
  const selectedWarehouseStock = useMemo(
    () =>
      (inventory?.warehouseStock.filter((row) => row.warehouseId === selectedWarehouseId) ?? []).sort(
        (first, second) => first.sku.localeCompare(second.sku),
      ),
    [inventory?.warehouseStock, selectedWarehouseId],
  );
  const visibleWarehouseStock = useMemo(
    () =>
      selectedWarehouseStock.filter((row) => {
        if (showInStockOnly && row.quantity <= 0) return false;
        if (showLowStockOnly && row.quantity > 5) return false;
        return true;
      }),
    [selectedWarehouseStock, showInStockOnly, showLowStockOnly],
  );
  const lowStockCount = selectedWarehouseStock.filter((row) => row.quantity <= 5).length;
  const activeTerminals = terminals?.filter((terminal) => terminal.active).length ?? 0;
  const availableStockByItem = useMemo(() => {
    const balances = new Map<string, number>();
    inventory?.warehouseStock
      .filter((row) => row.warehouseId === selectedWarehouseId)
      .forEach((row) => balances.set(row.itemId, Number(row.quantity) || 0));
    return balances;
  }, [inventory?.warehouseStock, selectedWarehouseId]);
  const getAvailableStock = (stockItemId: string) => availableStockByItem.get(stockItemId) ?? 0;
  const stockIssue = cartRows.find((row) => row.quantity > getAvailableStock(row.itemId));
  const selectedItemAvailableStock = selectedItem ? getAvailableStock(selectedItem.id) : 0;
  const updateCartQuantity = (itemIdToUpdate: string, nextQuantity: number) => {
    const available = getAvailableStock(itemIdToUpdate);
    if (nextQuantity > available) {
      notifications.show({
        color: 'yellow',
        title: 'Insufficient stock',
        message: `${selectedWarehouseName} has ${money(available)} available.`,
      });
      return;
    }
    setCartRows((rows) =>
      rows
        .map((row) => (row.itemId === itemIdToUpdate ? recalculateCartLine(row, nextQuantity) : row))
        .filter((row) => row.quantity > 0),
    );
  };
  const removeCartLine = (itemIdToRemove: string) => {
    setCartRows((rows) => rows.filter((row) => row.itemId !== itemIdToRemove));
  };
  const clearCart = () => {
    setCartRows([]);
    setPaidAmount(0);
  };
  const resetCounterSetup = () => {
    window.localStorage.removeItem(POS_PREFERENCES_KEY);
    setTerminalId('WEB-POS-01');
    setWarehouseId(defaultWarehouseId);
    setCashAccountId(defaultCashAccountId);
    setShowInStockOnly(true);
    setShowLowStockOnly(false);
    clearCart();
    notifications.show({ color: 'teal', title: 'Counter setup reset', message: 'POS preferences were restored to defaults.' });
  };
  const customerMutation = useMutation({
    mutationFn: () =>
      erpFetch<Party>('/api/accounting/customers', {
        method: 'POST',
        body: JSON.stringify({
          tenantId,
          name: newCustomerName.trim(),
          phone: newCustomerPhone.trim() || undefined,
          panVatNo: newCustomerPan.trim() || undefined,
        }),
      }),
    onSuccess: async (customer) => {
      notifications.show({ color: 'teal', title: 'Customer created', message: customer.name });
      setCustomerId(customer.id);
      setNewCustomerName('');
      setNewCustomerPhone('');
      setNewCustomerPan('');
      await refetchAccounting();
    },
    onError: (customerError) => {
      const statusPrefix = customerError instanceof ApiError ? `HTTP ${customerError.status}: ` : '';
      notifications.show({
        color: 'red',
        title: 'Unable to create customer',
        message: customerError instanceof Error ? `${statusPrefix}${customerError.message}` : 'Customer creation failed',
      });
    },
  });
  const createPosCustomer = () => {
    if (!tenantId) {
      notifications.show({ color: 'yellow', title: 'Company required', message: 'Select a company before creating customer.' });
      return;
    }
    if (!newCustomerName.trim()) {
      notifications.show({ color: 'yellow', title: 'Customer name required', message: 'Enter the customer name.' });
      return;
    }
    customerMutation.mutate();
  };
  const handleQuickCustomerKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      createPosCustomer();
    }
  };
  const selectExistingCustomerByPhone = (phone: string) => {
    const normalizedPhone = phone.replace(/\D/g, '');
    if (normalizedPhone.length < 5) return;
    const existingCustomer = customers.find((customer) => (customer.phone ?? '').replace(/\D/g, '') === normalizedPhone);
    if (!existingCustomer) return;
    if (existingCustomer.id === customerId) return;
    setCustomerId(existingCustomer.id);
    setNewCustomerName('');
    setNewCustomerPan('');
    notifications.show({ color: 'teal', title: 'Customer selected', message: existingCustomer.name });
  };
  const itemMutation = useMutation({
    mutationFn: () =>
      erpFetch<InventoryItem>('/api/inventory/items', {
        method: 'POST',
        body: JSON.stringify({
          tenantId,
          sku: newItemSku.trim(),
          name: newItemName.trim(),
          unit: newItemUnit.trim() || 'PCS',
          saleRate: Number(newItemSaleRate) || 0,
          purchaseRate: 0,
          vatRate: Number(newItemVatRate) || 0,
        }),
      }),
    onSuccess: async (item) => {
      notifications.show({ color: 'teal', title: 'Item created', message: `${item.sku} - ${item.name}` });
      setItemId(item.id);
      setNewItemSku('');
      setNewItemName('');
      setNewItemUnit('PCS');
      setNewItemSaleRate(0);
      setNewItemVatRate(13);
      await refetchInventory();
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
  const createPosItem = () => {
    if (!tenantId) {
      notifications.show({ color: 'yellow', title: 'Company required', message: 'Select a company before creating item.' });
      return;
    }
    if (!newItemSku.trim() || !newItemName.trim()) {
      notifications.show({ color: 'yellow', title: 'Item required', message: 'Enter SKU and item name.' });
      return;
    }
    if (existingQuickItem) {
      setItemId(existingQuickItem.id);
      setNewItemSku('');
      setNewItemName('');
      notifications.show({ color: 'teal', title: 'Item selected', message: `${existingQuickItem.sku} already exists.` });
      return;
    }
    itemMutation.mutate();
  };
  const handleQuickItemKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      createPosItem();
    }
  };
  const saleMutation = useMutation({
    mutationFn: async () => {
      await erpFetch('/api/accounting/sales-invoices', {
        method: 'POST',
        body: JSON.stringify({
          tenantId,
          fiscalYearId,
          customerId: customerId || defaultCustomerId,
          invoiceNo: posInvoiceNo,
          dateAd: currentDateAd,
          warehouseId: selectedWarehouseId,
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
            dateAd: currentDateAd,
            amount: receiptAmount,
            cashAccountId: cashAccountId || defaultCashAccountId,
            receivableAccountId,
            narration: `POS receipt for ${posInvoiceNo}`,
          }),
        });
      }

      return { receiptPosted: receiptAmount > 0 };
    },
    onSuccess: async ({ receiptPosted }) => {
      setLastReceipt({
        invoiceNo: posInvoiceNo,
        receiptNo: receiptPosted ? posReceiptNo : undefined,
        dateAd: currentDateAd,
        customerName: selectedCustomerName,
        terminalId: terminalId.trim() || 'WEB-POS-01',
        lines: cartRows,
        subtotal,
        vatTotal,
        grandTotal,
        paidAmount: Number(paidAmount) || 0,
        receiptAmount,
        changeDue,
        balanceDue,
      });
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
      minWidth: 190,
      cellRenderer: ({ data }: ICellRendererParams<CartLine>) =>
        data ? (
          <Group gap={4} wrap="nowrap">
            <Button size="xs" variant="light" onClick={() => updateCartQuantity(data.itemId, data.quantity - 1)}>
              -
            </Button>
            <Button size="xs" variant="light" onClick={() => updateCartQuantity(data.itemId, data.quantity + 1)}>
              +
            </Button>
            <Button size="xs" color="red" variant="light" onClick={() => removeCartLine(data.itemId)}>
              Remove
            </Button>
          </Group>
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
    if (!selectedWarehouseId) {
      notifications.show({ color: 'yellow', title: 'Warehouse required', message: 'Select a warehouse before adding POS items.' });
      return;
    }

    const rate = Number(nextItem.saleRate) || 0;
    const vatRate = Number(nextItem.vatRate) || 0;
    setCartRows((rows) => {
      const existing = rows.find((row) => row.itemId === nextItem.id);
      const nextQty = (existing?.quantity ?? 0) + nextQuantity;
      const available = getAvailableStock(nextItem.id);
      if (nextQty > available) {
        notifications.show({
          color: 'yellow',
          title: 'Insufficient stock',
          message: `${selectedWarehouseName} has ${money(available)} ${nextItem.unit} available.`,
        });
        return rows;
      }
      const nextLine: CartLine = {
        itemId: nextItem.id,
        sku: nextItem.sku,
        name: nextItem.name,
        quantity: 0,
        rate,
        vatRate,
        taxable: 0,
        vatAmount: 0,
        total: 0,
      };
      const recalculated = recalculateCartLine(nextLine, nextQty);
      return existing ? rows.map((row) => (row.itemId === nextItem.id ? recalculated : row)) : [...rows, recalculated];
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
    if (stockIssue) {
      notifications.show({
        color: 'yellow',
        title: 'Insufficient stock',
        message: `${stockIssue.name} needs ${money(stockIssue.quantity)}, but ${selectedWarehouseName} has ${money(getAvailableStock(stockIssue.itemId))}.`,
      });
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

  const holdCart = () => {
    if (!cartRows.length) {
      notifications.show({ color: 'yellow', title: 'Empty cart', message: 'Add items before holding a POS cart.' });
      return;
    }
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`;
    const heldAt = new Date().toISOString();
    const nextCart: HeldCart = {
      id,
      label: `${selectedCustomerName} - NPR ${money(grandTotal)}`,
      customerId: customerId || defaultCustomerId,
      warehouseId: warehouseId || defaultWarehouseId,
      cashAccountId: cashAccountId || defaultCashAccountId,
      paidAmount: Number(paidAmount) || 0,
      lines: cartRows,
      total: grandTotal,
      heldAt,
    };
    setHeldCarts((current) => [nextCart, ...current].slice(0, 20));
    setSelectedHeldCartId(id);
    setCartRows([]);
    setPaidAmount(0);
    notifications.show({ color: 'teal', title: 'Cart held', message: 'Current POS cart is saved for recall.' });
  };

  const recallHeldCart = (id = selectedHeldCartId) => {
    const heldCart = heldCarts.find((cart) => cart.id === id);
    if (!heldCart) {
      notifications.show({ color: 'yellow', title: 'Held cart required', message: 'Select a held cart to recall.' });
      return;
    }
    if (cartRows.length) {
      notifications.show({ color: 'yellow', title: 'Cart not empty', message: 'Hold or clear current cart before recalling another cart.' });
      return;
    }
    setCustomerId(heldCart.customerId);
    setWarehouseId(heldCart.warehouseId);
    setCashAccountId(heldCart.cashAccountId);
    setPaidAmount(heldCart.paidAmount);
    setCartRows(heldCart.lines);
    setHeldCarts((current) => current.filter((cart) => cart.id !== heldCart.id));
    setSelectedHeldCartId('');
    notifications.show({ color: 'teal', title: 'Cart recalled', message: heldCart.label });
  };

  const discardHeldCart = () => {
    if (!selectedHeldCartId) return;
    setHeldCarts((current) => current.filter((cart) => cart.id !== selectedHeldCartId));
    setSelectedHeldCartId('');
    notifications.show({ color: 'teal', title: 'Held cart removed', message: 'Selected held cart was discarded.' });
  };

  const printReceiptDocument = (receipt: LastReceipt) => {
    const receiptWindow = window.open('', 'pos-receipt', 'width=420,height=680');
    if (!receiptWindow) {
      notifications.show({ color: 'yellow', title: 'Print blocked', message: 'Allow popups to print the POS receipt.' });
      return;
    }

    const rows = receipt.lines
      .map(
        (line) => `
          <tr>
            <td>${escapeHtml(line.name)}<br /><small>${escapeHtml(line.sku)} x ${line.quantity}</small></td>
            <td class="right">${money(line.rate)}</td>
            <td class="right">${money(line.total)}</td>
          </tr>
        `,
      )
      .join('');

    receiptWindow.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>${escapeHtml(receipt.invoiceNo)}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 16px; color: #111827; }
            h1 { font-size: 18px; margin: 0 0 4px; text-align: center; }
            .meta, small { color: #4b5563; font-size: 11px; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; }
            th, td { border-bottom: 1px solid #e5e7eb; padding: 6px 0; font-size: 12px; vertical-align: top; }
            .right { text-align: right; }
            .total td { font-weight: 700; font-size: 14px; }
            .footer { margin-top: 16px; text-align: center; font-size: 11px; color: #4b5563; }
            @media print { body { margin: 0; } button { display: none; } }
          </style>
        </head>
        <body>
          <h1>Nepal ERP</h1>
          <div class="meta">Invoice: ${escapeHtml(receipt.invoiceNo)}</div>
          ${receipt.receiptNo ? `<div class="meta">Receipt: ${escapeHtml(receipt.receiptNo)}</div>` : ''}
          <div class="meta">Date: ${escapeHtml(receipt.dateAd)}</div>
          <div class="meta">Customer: ${escapeHtml(receipt.customerName)}</div>
          <div class="meta">Terminal: ${escapeHtml(receipt.terminalId)}</div>
          <table>
            <thead>
              <tr><th>Item</th><th class="right">Rate</th><th class="right">Amount</th></tr>
            </thead>
            <tbody>${rows}</tbody>
            <tfoot>
              <tr><td colspan="2">Taxable</td><td class="right">${money(receipt.subtotal)}</td></tr>
              <tr><td colspan="2">VAT</td><td class="right">${money(receipt.vatTotal)}</td></tr>
              <tr class="total"><td colspan="2">Grand Total</td><td class="right">NPR ${money(receipt.grandTotal)}</td></tr>
              <tr><td colspan="2">Paid</td><td class="right">${money(receipt.paidAmount)}</td></tr>
              <tr><td colspan="2">Receipt</td><td class="right">${money(receipt.receiptAmount)}</td></tr>
              <tr><td colspan="2">Change</td><td class="right">${money(receipt.changeDue)}</td></tr>
              <tr><td colspan="2">Balance</td><td class="right">${money(receipt.balanceDue)}</td></tr>
            </tfoot>
          </table>
          <div class="footer">Thank you</div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    receiptWindow.document.close();
  };

  const printLastReceipt = () => {
    if (!lastReceipt) return;
    printReceiptDocument(lastReceipt);
  };

  const reprintSelectedPosBill = () => {
    if (!selectedPosBill) {
      notifications.show({ color: 'yellow', title: 'POS bill required', message: 'Select a POS bill to reprint.' });
      return;
    }

    const matchingReceipt = todayPosReceipts.find((receipt) => receipt.narration?.includes(selectedPosBill.invoiceNo));
    const receiptTotal = Number(matchingReceipt?.amount ?? 0);
    const receiptLines = selectedPosBill.items.map((line) => {
      const quantityValue = Number(line.quantity) || 0;
      const rateValue = Number(line.rate) || 0;
      const vatRateValue = Number(line.vatRate) || 0;
      const taxable = quantityValue * rateValue;
      const vatAmount = (taxable * vatRateValue) / 100;
      return {
        itemId: line.item.id,
        sku: line.item.sku,
        name: line.item.name,
        quantity: quantityValue,
        rate: rateValue,
        vatRate: vatRateValue,
        taxable,
        vatAmount,
        total: taxable + vatAmount,
      };
    });
    const receipt: LastReceipt = {
      invoiceNo: selectedPosBill.invoiceNo,
      receiptNo: matchingReceipt?.voucherNo,
      dateAd: String(selectedPosBill.dateAd).slice(0, 10),
      customerName: selectedPosBill.customer?.name ?? 'Walk-in Customer',
      terminalId: terminalId.trim() || 'WEB-POS-01',
      lines: receiptLines,
      subtotal: Number(selectedPosBill.subtotal) || 0,
      vatTotal: Number(selectedPosBill.vatAmount) || 0,
      grandTotal: Number(selectedPosBill.total) || 0,
      paidAmount: receiptTotal,
      receiptAmount: receiptTotal,
      changeDue: 0,
      balanceDue: Math.max((Number(selectedPosBill.total) || 0) - receiptTotal, 0),
    };
    setLastReceipt(receipt);
    printReceiptDocument(receipt);
  };

  const printShiftSummary = () => {
    const summaryWindow = window.open('', 'pos-shift-summary', 'width=480,height=720');
    if (!summaryWindow) {
      notifications.show({ color: 'yellow', title: 'Print blocked', message: 'Allow popups to print the POS shift summary.' });
      return;
    }

    const invoiceRows = todayPosInvoices
      .map(
        (invoice) => `
          <tr>
            <td>${escapeHtml(invoice.invoiceNo)}</td>
            <td>${escapeHtml(invoice.customer?.name ?? '-')}</td>
            <td class="right">${money(invoice.total)}</td>
          </tr>
        `,
      )
      .join('');

    summaryWindow.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>POS Shift ${escapeHtml(currentDateAd)}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 16px; color: #111827; }
            h1 { font-size: 18px; margin: 0 0 4px; text-align: center; }
            h2 { font-size: 13px; margin: 16px 0 6px; }
            .meta { color: #4b5563; font-size: 11px; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th, td { border-bottom: 1px solid #e5e7eb; padding: 6px 0; font-size: 12px; vertical-align: top; }
            .right { text-align: right; }
            .total td { font-weight: 700; font-size: 14px; }
            @media print { body { margin: 0; } }
          </style>
        </head>
        <body>
          <h1>POS Shift Summary</h1>
          <div class="meta">Date: ${escapeHtml(currentDateAd)}</div>
          <div class="meta">Terminal: ${escapeHtml(terminalId.trim() || 'WEB-POS-01')}</div>
          <table>
            <tbody>
              <tr><td>Bills</td><td class="right">${todayPosInvoices.length}</td></tr>
              <tr><td>Receipts</td><td class="right">${todayPosReceipts.length}</td></tr>
              <tr><td>Held carts</td><td class="right">${heldCarts.length}</td></tr>
              <tr class="total"><td>Sales</td><td class="right">NPR ${money(todaySalesTotal)}</td></tr>
              <tr><td>Cash / Receipt</td><td class="right">NPR ${money(todayReceiptTotal)}</td></tr>
              <tr><td>Credit</td><td class="right">NPR ${money(todayCreditTotal)}</td></tr>
            </tbody>
          </table>
          <h2>POS Bills</h2>
          <table>
            <thead><tr><th>Invoice</th><th>Customer</th><th class="right">Total</th></tr></thead>
            <tbody>${invoiceRows || '<tr><td colspan="3">No POS bills today</td></tr>'}</tbody>
          </table>
          <script>window.print();</script>
        </body>
      </html>
    `);
    summaryWindow.document.close();
  };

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

  useHotkeys('alt+h', (event) => {
    event.preventDefault();
    holdCart();
  });

  useHotkeys('alt+l', (event) => {
    event.preventDefault();
    recallHeldCart();
  });

  useHotkeys('alt+z', (event) => {
    event.preventDefault();
    printShiftSummary();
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
    try {
      const stored = window.localStorage.getItem(HELD_CARTS_KEY);
      if (stored) setHeldCarts(JSON.parse(stored) as HeldCart[]);
    } catch {
      setHeldCarts([]);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(HELD_CARTS_KEY, JSON.stringify(heldCarts));
  }, [heldCarts]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(POS_PREFERENCES_KEY);
      if (!stored) return;
      const preferences = JSON.parse(stored) as PosPreferences;
      if (preferences.terminalId) setTerminalId(preferences.terminalId);
      if (preferences.warehouseId) setWarehouseId(preferences.warehouseId);
      if (preferences.cashAccountId) setCashAccountId(preferences.cashAccountId);
      if (typeof preferences.showInStockOnly === 'boolean') setShowInStockOnly(preferences.showInStockOnly);
      if (typeof preferences.showLowStockOnly === 'boolean') setShowLowStockOnly(preferences.showLowStockOnly);
    } catch {
      window.localStorage.removeItem(POS_PREFERENCES_KEY);
    } finally {
      setPreferencesLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!preferencesLoaded) return;
    const preferences: PosPreferences = {
      terminalId,
      warehouseId,
      cashAccountId,
      showInStockOnly,
      showLowStockOnly,
    };
    window.localStorage.setItem(POS_PREFERENCES_KEY, JSON.stringify(preferences));
  }, [cashAccountId, preferencesLoaded, showInStockOnly, showLowStockOnly, terminalId, warehouseId]);

  useEffect(() => {
    if (defaultCustomerId && !customerId) setCustomerId(defaultCustomerId);
    if (defaultWarehouseId && !warehouseId) setWarehouseId(defaultWarehouseId);
    if (defaultCashAccountId && !cashAccountId) setCashAccountId(defaultCashAccountId);
  }, [cashAccountId, customerId, defaultCashAccountId, defaultCustomerId, defaultWarehouseId, warehouseId]);

  useEffect(() => {
    if (!cartRows.length && paidAmount) setPaidAmount(0);
  }, [cartRows.length, paidAmount]);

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
                data={customerOptions}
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
            <Group mb="md" grow align="end">
              <TextInput
                label="Quick customer"
                placeholder="Customer name"
                value={newCustomerName}
                onChange={(event) => setNewCustomerName(event.currentTarget.value)}
                onKeyDown={handleQuickCustomerKeyDown}
              />
              <TextInput
                label="Phone"
                placeholder="Optional"
                value={newCustomerPhone}
                onBlur={() => selectExistingCustomerByPhone(newCustomerPhone)}
                onChange={(event) => {
                  setNewCustomerPhone(event.currentTarget.value);
                  selectExistingCustomerByPhone(event.currentTarget.value);
                }}
                onKeyDown={handleQuickCustomerKeyDown}
              />
              <TextInput
                label="PAN / VAT"
                placeholder="Optional"
                value={newCustomerPan}
                onChange={(event) => setNewCustomerPan(event.currentTarget.value)}
                onKeyDown={handleQuickCustomerKeyDown}
              />
              <Button loading={customerMutation.isPending} onClick={createPosCustomer}>
                Add Customer
              </Button>
            </Group>
            <Group mb="md" grow align="end">
              <TextInput
                label="Quick item"
                placeholder="SKU"
                value={newItemSku}
                onChange={(event) => setNewItemSku(event.currentTarget.value)}
                onKeyDown={handleQuickItemKeyDown}
              />
              <TextInput
                label="Item name"
                placeholder="Name"
                value={newItemName}
                onChange={(event) => setNewItemName(event.currentTarget.value)}
                onKeyDown={handleQuickItemKeyDown}
              />
              <TextInput
                label="Unit"
                value={newItemUnit}
                onChange={(event) => setNewItemUnit(event.currentTarget.value)}
                onKeyDown={handleQuickItemKeyDown}
              />
              <NumberInput label="Sale rate" min={0} value={newItemSaleRate} onChange={(value) => setNewItemSaleRate(Number(value) || 0)} />
              <NumberInput label="VAT %" min={0} value={newItemVatRate} onChange={(value) => setNewItemVatRate(Number(value) || 0)} />
              <Button loading={itemMutation.isPending} onClick={createPosItem}>
                {existingQuickItem ? 'Select Existing' : 'Add Item'}
              </Button>
            </Group>
            {selectedItem ? (
              <Alert color={selectedItemAvailableStock > 0 ? 'teal' : 'yellow'} mb="md">
                {selectedWarehouseName}: {money(selectedItemAvailableStock)} {selectedItem.unit} available for {selectedItem.sku}
              </Alert>
            ) : null}
            {stockIssue ? (
              <Alert color="red" mb="md" title="Cart exceeds stock">
                {stockIssue.name} quantity is {money(stockIssue.quantity)}, but {selectedWarehouseName} has {money(getAvailableStock(stockIssue.itemId))}.
              </Alert>
            ) : null}
            <AgGridTable rows={cartRows} columns={cartColumns} height={320} />
          </Card>
          <Card id="pos-bills-register" withBorder radius="md" mt="md">
            <Group justify="space-between" mb="md">
              <div>
                <Title order={3}>Today POS Bills</Title>
                <Text size="sm" c="dimmed">Posted POS invoices for the active counter date.</Text>
              </div>
              <Badge variant="light">{todayPosInvoices.length}</Badge>
            </Group>
            <Group mb="md" align="end">
              <Select
                searchable
                label="Reprint bill"
                placeholder="Select POS invoice"
                data={todayPosInvoices.map((invoice) => ({
                  value: invoice.id,
                  label: `${invoice.invoiceNo} - ${invoice.customer?.name ?? 'Walk-in'} - NPR ${money(invoice.total)}`,
                }))}
                value={selectedPosBillId || null}
                onChange={(value) => setSelectedPosBillId(value ?? '')}
              />
              <Button variant="light" disabled={!selectedPosBillId} onClick={reprintSelectedPosBill}>
                Reprint
              </Button>
            </Group>
            <AgGridTable
              rows={todayPosInvoices}
              columns={posBillColumns}
              height={260}
              exportFileName={`pos-bills-${currentDateAd}.csv`}
            />
          </Card>
          <Card id="pos-stock-register" withBorder radius="md" mt="md">
            <Group justify="space-between" mb="md">
              <div>
                <Title order={3}>Available Stock</Title>
                <Text size="sm" c="dimmed">{selectedWarehouseName}</Text>
              </div>
              <Group gap="xs">
                <Badge color={lowStockCount > 0 ? 'yellow' : 'teal'} variant="light">
                  {lowStockCount} Low
                </Badge>
                <Badge variant="light">{visibleWarehouseStock.length} Items</Badge>
              </Group>
            </Group>
            <Group mb="md">
              <Switch
                label="In stock only"
                checked={showInStockOnly}
                onChange={(event) => setShowInStockOnly(event.currentTarget.checked)}
              />
              <Switch
                label="Low stock only"
                checked={showLowStockOnly}
                onChange={(event) => setShowLowStockOnly(event.currentTarget.checked)}
              />
            </Group>
            <AgGridTable
              rows={visibleWarehouseStock}
              columns={warehouseStockColumns}
              height={300}
              exportFileName={`pos-stock-${selectedWarehouseName.replace(/\s+/g, '-').toLowerCase()}-${currentDateAd}.csv`}
            />
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack>
            <Card id="pos-shift-summary" withBorder radius="md">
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
              <Group justify="space-between" mb="xs">
                <div>
                  <Text fw={700}>Today POS</Text>
                  <Text size="sm" c="dimmed">{currentDateAd}</Text>
                </div>
                <Group gap="xs">
                  <Badge variant="light">{todayPosInvoices.length} Bill{todayPosInvoices.length === 1 ? '' : 's'}</Badge>
                  <Button size="xs" variant="light" onClick={printShiftSummary}>Print</Button>
                </Group>
              </Group>
              <Group justify="space-between">
                <Text size="sm" c="dimmed">Sales</Text>
                <Text size="sm" fw={700}>NPR {money(todaySalesTotal)}</Text>
              </Group>
              <Group justify="space-between">
                <Text size="sm" c="dimmed">Receipts</Text>
                <Text size="sm" fw={700}>NPR {money(todayReceiptTotal)}</Text>
              </Group>
              <Group justify="space-between">
                <Text size="sm" c="dimmed">Credit</Text>
                <Text size="sm" fw={700} c={todayCreditTotal > 0 ? 'red' : 'teal'}>
                  NPR {money(todayCreditTotal)}
                </Text>
              </Group>
              <Group justify="space-between">
                <Text size="sm" c="dimmed">Held carts</Text>
                <Text size="sm" fw={700}>{heldCarts.length}</Text>
              </Group>
            </Card>
            <Card withBorder radius="md">
              <Stack>
                <TextInput label="Terminal ID" value={terminalId} onChange={(event) => setTerminalId(event.currentTarget.value)} />
                <Button loading={registerTerminal.isPending} disabled={!tenantId} onClick={syncTerminal}>
                  Register / Sync Terminal
                </Button>
                <Button color="red" variant="light" onClick={resetCounterSetup}>
                  Reset Counter Setup
                </Button>
              </Stack>
            </Card>
            <SimpleGrid cols={2}>
              <Button size="lg" loading={saleMutation.isPending} disabled={!cartRows.length} onClick={postSale}>F8 Sales</Button>
              <Button size="lg" variant="light" disabled={!cartRows.length} onClick={acceptExactCash}>F5 Cash</Button>
              <Button size="lg" variant="light" loading={saleMutation.isPending} disabled={!cartRows.length} onClick={postSale}>F6 Receipt</Button>
              <Button size="lg" color="red" variant="light" onClick={clearCart}>Esc Cancel</Button>
            </SimpleGrid>
            <Card withBorder radius="md">
              <Stack gap="xs">
                <Group justify="space-between">
                  <Text fw={700}>Held Carts</Text>
                  <Badge variant="light">{heldCarts.length}</Badge>
                </Group>
                <Select
                  searchable
                  placeholder="Select held cart"
                  data={heldCarts.map((cart) => ({
                    value: cart.id,
                    label: `${cart.label} (${cart.lines.length} item${cart.lines.length === 1 ? '' : 's'})`,
                  }))}
                  value={selectedHeldCartId || null}
                  onChange={(value) => setSelectedHeldCartId(value ?? '')}
                />
                <SimpleGrid cols={3}>
                  <Button size="xs" variant="light" disabled={!cartRows.length} onClick={holdCart}>Hold</Button>
                  <Button size="xs" variant="light" disabled={!selectedHeldCartId} onClick={() => recallHeldCart()}>Recall</Button>
                  <Button size="xs" color="red" variant="light" disabled={!selectedHeldCartId} onClick={discardHeldCart}>Discard</Button>
                </SimpleGrid>
              </Stack>
            </Card>
            {lastReceipt ? (
              <Card withBorder radius="md">
                <Group justify="space-between" mb="xs">
                  <div>
                    <Text fw={700}>Last Receipt</Text>
                    <Text size="sm" c="dimmed">
                      {lastReceipt.invoiceNo}
                      {lastReceipt.receiptNo ? ` / ${lastReceipt.receiptNo}` : ' / credit'}
                    </Text>
                  </div>
                  <Button size="xs" variant="light" onClick={printLastReceipt}>Print</Button>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">Total</Text>
                  <Text size="sm" fw={700}>NPR {money(lastReceipt.grandTotal)}</Text>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">Paid</Text>
                  <Text size="sm" fw={700}>NPR {money(lastReceipt.paidAmount)}</Text>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">Balance</Text>
                  <Text size="sm" fw={700} c={lastReceipt.balanceDue > 0 ? 'red' : 'teal'}>
                    NPR {money(lastReceipt.balanceDue)}
                  </Text>
                </Group>
              </Card>
            ) : null}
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
