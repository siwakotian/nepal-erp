'use client';

import {
  Alert,
  Button,
  Card,
  Grid,
  Group,
  Loader,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { ColDef } from 'ag-grid-community';
import { useEffect, useState } from 'react';
import { SubmitHandler, useFormContext } from 'react-hook-form';
import { useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { BsAdDatePicker } from '../../components/date/bs-ad-date-picker';
import { FormShell } from '../../components/forms/form-shell';
import { AgGridTable } from '../../components/tables/ag-grid-table';
import {
  CashBookLine,
  FinancialStatementRow,
  GeneralLedgerLine,
  JournalRegisterEntry,
  PurchaseInvoice,
  SalesInvoice,
  SettlementVoucher,
  TrialBalanceRow,
  VatBookRow,
} from '../../lib/api';
import { openWorkflow } from '../../lib/workflow-navigation';
import { ApiError, erpFetch } from '../../services/api-client';
import { useErpStore } from '../../stores/use-erp-store';
import { useAccountingDashboard } from './use-accounting-dashboard';

const invoiceSchema = z
  .object({
    invoiceNo: z.string().min(1, 'Invoice number is required'),
    kind: z.enum(['sales', 'purchase']),
    dateAd: z.string().min(1),
    partyId: z.string().min(1, 'Customer or vendor is required'),
    itemId: z.string().min(1, 'Item is required'),
    warehouseId: z.string().min(1, 'Warehouse is required'),
    receivableAccountId: z.string().optional(),
    salesAccountId: z.string().optional(),
    vatPayableAccountId: z.string().optional(),
    payableAccountId: z.string().optional(),
    purchaseAccountId: z.string().optional(),
    vatReceivableAccountId: z.string().optional(),
    quantity: z.coerce.number().positive(),
    rate: z.coerce.number().nonnegative(),
    vatRate: z.coerce.number().nonnegative(),
  })
  .superRefine((values, context) => {
    const requiredFields =
      values.kind === 'purchase'
        ? ([
            ['payableAccountId', 'Payable account is required'],
            ['purchaseAccountId', 'Purchase account is required'],
            ['vatReceivableAccountId', 'VAT receivable account is required'],
          ] as const)
        : ([
            ['receivableAccountId', 'Receivable account is required'],
            ['salesAccountId', 'Sales account is required'],
            ['vatPayableAccountId', 'VAT payable account is required'],
          ] as const);

    requiredFields.forEach(([field, message]) => {
      if (!values[field]) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message });
      }
    });
  });

type InvoiceFormValue = z.infer<typeof invoiceSchema>;

const settlementSchema = z.object({
  kind: z.enum(['receipt', 'payment']),
  voucherNo: z.string().min(1, 'Voucher number is required'),
  dateAd: z.string().min(1),
  cashAccount: z.string().min(1, 'Cash or bank account is required'),
  partyAccount: z.string().min(1, 'Party account is required'),
  amount: z.coerce.number().positive(),
  narration: z.string().optional(),
});

type SettlementFormValue = z.infer<typeof settlementSchema>;

const journalSchema = z.object({
  voucherNo: z.string().min(1, 'Voucher number is required'),
  dateAd: z.string().min(1),
  debitAccount: z.string().min(1, 'Debit account is required'),
  creditAccount: z.string().min(1, 'Credit account is required'),
  amount: z.coerce.number().positive(),
  narration: z.string().optional(),
  memo: z.string().optional(),
});

type JournalFormValue = z.infer<typeof journalSchema>;

const money = (value: string | number) =>
  Number(value).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const toOption = (item: { id: string; code?: string; sku?: string; name: string }) => ({
  value: item.id,
  label: `${item.code ?? item.sku ?? ''}${item.code || item.sku ? ' - ' : ''}${item.name}`,
});

const findAccountId = (
  accounts: { id: string; name: string; code: string }[],
  terms: string[],
  fallbackIndex = 0,
) =>
  accounts.find((account) => {
    const label = `${account.code} ${account.name}`.toLowerCase();
    return terms.some((term) => label.includes(term));
  })?.id ??
  accounts[fallbackIndex]?.id ??
  '';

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

const salesColumns: ColDef<SalesInvoice>[] = [
  { field: 'invoiceNo', headerName: 'Invoice No.' },
  { headerName: 'Customer', valueGetter: ({ data }) => data?.customer?.name ?? '-' },
  { field: 'dateAd', headerName: 'Date A.D.', valueFormatter: ({ value }) => String(value ?? '').slice(0, 10) },
  { field: 'subtotal', headerName: 'Taxable', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'vatAmount', headerName: 'VAT', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'total', headerName: 'Total', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'status', headerName: 'Status' },
];

const purchaseColumns: ColDef<PurchaseInvoice>[] = [
  { field: 'invoiceNo', headerName: 'Invoice No.' },
  { headerName: 'Vendor', valueGetter: ({ data }) => data?.vendor?.name ?? '-' },
  { field: 'dateAd', headerName: 'Date A.D.', valueFormatter: ({ value }) => String(value ?? '').slice(0, 10) },
  { field: 'subtotal', headerName: 'Taxable', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'vatAmount', headerName: 'VAT', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'total', headerName: 'Total', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'status', headerName: 'Status' },
];

const journalColumns: ColDef<JournalRegisterEntry>[] = [
  { field: 'voucherNo', headerName: 'Voucher' },
  { field: 'dateAd', headerName: 'Date A.D.', valueFormatter: ({ value }) => String(value ?? '').slice(0, 10) },
  { field: 'source', headerName: 'Source' },
  { field: 'narration', headerName: 'Narration', minWidth: 220 },
  { field: 'debit', headerName: 'Debit', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'credit', headerName: 'Credit', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
];

const settlementColumns: ColDef<SettlementVoucher>[] = [
  { field: 'voucherNo', headerName: 'Voucher' },
  { field: 'dateAd', headerName: 'Date A.D.', valueFormatter: ({ value }) => String(value ?? '').slice(0, 10) },
  { field: 'amount', headerName: 'Amount', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'narration', headerName: 'Narration', minWidth: 220 },
];

const cashBookColumns: ColDef<CashBookLine>[] = [
  { field: 'voucherNo', headerName: 'Voucher' },
  { field: 'dateAd', headerName: 'Date A.D.', valueFormatter: ({ value }) => String(value ?? '').slice(0, 10) },
  { field: 'source', headerName: 'Source' },
  { headerName: 'Cash / Bank A/C', valueGetter: ({ data }) => data?.account ? `${data.account.code} - ${data.account.name}` : '-' },
  { field: 'narration', headerName: 'Narration', minWidth: 220 },
  { field: 'receipt', headerName: 'Receipt', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'payment', headerName: 'Payment', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'balance', headerName: 'Balance', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
];

const statementColumns: ColDef<FinancialStatementRow>[] = [
  { field: 'code', headerName: 'Code' },
  { field: 'name', headerName: 'Account', minWidth: 220 },
  { field: 'type', headerName: 'Type' },
  { field: 'amount', headerName: 'Amount', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
];

const ledgerColumns: ColDef<GeneralLedgerLine>[] = [
  { field: 'voucherNo', headerName: 'Voucher' },
  { field: 'dateAd', headerName: 'Date A.D.', valueFormatter: ({ value }) => String(value ?? '').slice(0, 10) },
  { field: 'source', headerName: 'Source' },
  { headerName: 'Opposite A/C', valueGetter: ({ data }) => data?.oppositeAccount ? `${data.oppositeAccount.code} - ${data.oppositeAccount.name}` : '-' },
  { field: 'narration', headerName: 'Narration', minWidth: 220 },
  { field: 'memo', headerName: 'Memo' },
  { field: 'debit', headerName: 'Debit', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'credit', headerName: 'Credit', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'balance', headerName: 'Balance', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
];

const trialColumns: ColDef<TrialBalanceRow>[] = [
  { field: 'code', headerName: 'Code' },
  { field: 'name', headerName: 'Account', minWidth: 220 },
  { field: 'type', headerName: 'Type' },
  { field: 'debit', headerName: 'Debit', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'credit', headerName: 'Credit', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'balance', headerName: 'Balance', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
];

const vatColumns: ColDef<VatBookRow>[] = [
  { field: 'invoiceNo', headerName: 'Invoice No.' },
  { field: 'partyName', headerName: 'Party', minWidth: 220 },
  { field: 'panVatNo', headerName: 'PAN/VAT' },
  { field: 'dateAd', headerName: 'Date A.D.', valueFormatter: ({ value }) => String(value ?? '').slice(0, 10) },
  { field: 'taxableAmount', headerName: 'Taxable', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'vatAmount', headerName: 'VAT', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'total', headerName: 'Total', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'status', headerName: 'Status' },
];

function InvoiceFields() {
  const { register, setValue, watch } = useFormContext<InvoiceFormValue>();
  const calendarMode = useErpStore((state) => state.company.calendarMode);
  const tenantId = useErpStore((state) => state.company.tenantId);
  const { data } = useAccountingDashboard(tenantId, useErpStore.getState().company.fiscalYearId);
  const dateAd = watch('dateAd');
  const kind = watch('kind');
  const invoiceNo = watch('invoiceNo');
  const activeAccounts = data?.accounts.filter((account) => account.active) ?? [];
  const assetAccounts = activeAccounts.filter((account) => account.type === 'ASSET');
  const liabilityAccounts = activeAccounts.filter((account) => account.type === 'LIABILITY');
  const incomeAccounts = activeAccounts.filter((account) => account.type === 'INCOME');
  const expenseAccounts = activeAccounts.filter((account) => account.type === 'EXPENSE');
  const parties = kind === 'purchase' ? data?.vendors ?? [] : data?.customers ?? [];
  const activeItems = data?.items.filter((item) => item.active) ?? [];
  const activeWarehouses = data?.warehouses.filter((warehouse) => warehouse.active) ?? [];
  const partyId = watch('partyId');
  const itemId = watch('itemId');
  const warehouseId = watch('warehouseId');
  const receivableAccountId = watch('receivableAccountId');
  const salesAccountId = watch('salesAccountId');
  const vatPayableAccountId = watch('vatPayableAccountId');
  const payableAccountId = watch('payableAccountId');
  const purchaseAccountId = watch('purchaseAccountId');
  const vatReceivableAccountId = watch('vatReceivableAccountId');
  const quantity = watch('quantity');
  const rate = watch('rate');
  const vatRate = watch('vatRate');
  const defaultPartyId = parties[0]?.id ?? '';
  const defaultItemId = activeItems[0]?.id ?? '';
  const defaultWarehouseId = activeWarehouses[0]?.id ?? '';
  const defaultReceivableAccountId = findAccountId(assetAccounts, ['receivable', 'customer', 'debtor']);
  const defaultSalesAccountId = findAccountId(incomeAccounts, ['sales', 'revenue']);
  const defaultVatPayableAccountId = findAccountId(liabilityAccounts, ['vat', 'tax']);
  const defaultPayableAccountId = findAccountId(liabilityAccounts, ['payable', 'vendor', 'creditor']);
  const defaultPurchaseAccountId = findAccountId(expenseAccounts, ['purchase', 'cost']);
  const defaultVatReceivableAccountId = findAccountId(assetAccounts, ['vat', 'tax'], 1);
  const selectedItem = activeItems.find((item) => item.id === (itemId || defaultItemId));
  const invoicePrefix = kind === 'purchase' ? 'P-' : 'S-';
  const otherInvoicePrefix = kind === 'purchase' ? 'S-' : 'P-';
  const defaultInvoiceNo = nextDocumentNumber(
    invoicePrefix,
    kind === 'purchase'
      ? data?.purchaseInvoices.map((invoice) => invoice.invoiceNo) ?? []
      : data?.salesInvoices.map((invoice) => invoice.invoiceNo) ?? [],
  );
  const hasPartyId = parties.some((party) => party.id === partyId);
  const hasItemId = activeItems.some((item) => item.id === itemId);
  const hasWarehouseId = activeWarehouses.some((warehouse) => warehouse.id === warehouseId);
  const hasReceivableAccountId = assetAccounts.some((account) => account.id === receivableAccountId);
  const hasSalesAccountId = incomeAccounts.some((account) => account.id === salesAccountId);
  const hasVatPayableAccountId = liabilityAccounts.some((account) => account.id === vatPayableAccountId);
  const hasPayableAccountId = liabilityAccounts.some((account) => account.id === payableAccountId);
  const hasPurchaseAccountId = expenseAccounts.some((account) => account.id === purchaseAccountId);
  const hasVatReceivableAccountId = assetAccounts.some((account) => account.id === vatReceivableAccountId);

  useEffect(() => {
    if (!dateAd) setValue('dateAd', todayAd(), { shouldValidate: true });
    if (!invoiceNo || invoiceNo.startsWith(otherInvoicePrefix)) {
      setValue('invoiceNo', defaultInvoiceNo, { shouldValidate: true });
    }
    if (defaultPartyId && !hasPartyId) setValue('partyId', defaultPartyId, { shouldValidate: true });
    if (defaultItemId && !hasItemId) setValue('itemId', defaultItemId, { shouldValidate: true });
    if (defaultWarehouseId && !hasWarehouseId) setValue('warehouseId', defaultWarehouseId, { shouldValidate: true });

    if (kind === 'purchase') {
      if (defaultPayableAccountId && !hasPayableAccountId) setValue('payableAccountId', defaultPayableAccountId, { shouldValidate: true });
      if (defaultPurchaseAccountId && !hasPurchaseAccountId) setValue('purchaseAccountId', defaultPurchaseAccountId, { shouldValidate: true });
      if (defaultVatReceivableAccountId && !hasVatReceivableAccountId) {
        setValue('vatReceivableAccountId', defaultVatReceivableAccountId, { shouldValidate: true });
      }
      return;
    }

    if (defaultReceivableAccountId && !hasReceivableAccountId) setValue('receivableAccountId', defaultReceivableAccountId, { shouldValidate: true });
    if (defaultSalesAccountId && !hasSalesAccountId) setValue('salesAccountId', defaultSalesAccountId, { shouldValidate: true });
    if (defaultVatPayableAccountId && !hasVatPayableAccountId) setValue('vatPayableAccountId', defaultVatPayableAccountId, { shouldValidate: true });
  }, [
    defaultItemId,
    defaultInvoiceNo,
    defaultPartyId,
    defaultPayableAccountId,
    defaultPurchaseAccountId,
    defaultReceivableAccountId,
    defaultSalesAccountId,
    defaultVatPayableAccountId,
    defaultVatReceivableAccountId,
    defaultWarehouseId,
    hasItemId,
    hasPartyId,
    hasPayableAccountId,
    hasPurchaseAccountId,
    hasReceivableAccountId,
    hasSalesAccountId,
    hasVatPayableAccountId,
    hasVatReceivableAccountId,
    hasWarehouseId,
    invoiceNo,
    kind,
    dateAd,
    otherInvoicePrefix,
    setValue,
  ]);

  useEffect(() => {
    if (!selectedItem) return;
    const nextRate = kind === 'purchase' ? Number(selectedItem.purchaseRate) : Number(selectedItem.saleRate);
    setValue('rate', Number.isFinite(nextRate) ? nextRate : 0, { shouldValidate: true });
    setValue('vatRate', Number(selectedItem.vatRate) || 13, { shouldValidate: true });
  }, [kind, selectedItem, setValue]);

  return (
    <Grid>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label="Voucher type"
          data={[
            { value: 'sales', label: 'Sales Invoice' },
            { value: 'purchase', label: 'Purchase Invoice' },
          ]}
          value={kind ?? 'sales'}
          onChange={(value) => setValue('kind', (value as InvoiceFormValue['kind']) ?? 'sales')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <TextInput label="Invoice no." {...register('invoiceNo')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 6 }}>
        <BsAdDatePicker label="Invoice date" value={dateAd} bsValue="2083-04-01" mode={calendarMode} onChange={(next) => setValue('dateAd', next)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <Select
          label={kind === 'purchase' ? 'Vendor' : 'Customer'}
          data={parties.map((party) => ({ value: party.id, label: party.name }))}
          value={partyId || defaultPartyId || null}
          onChange={(value) => setValue('partyId', value ?? '')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <Select
          label="Item"
          data={activeItems.map(toOption)}
          value={itemId || defaultItemId || null}
          onChange={(value) => setValue('itemId', value ?? '')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <Select
          label="Warehouse"
          data={activeWarehouses.map(toOption)}
          value={warehouseId || defaultWarehouseId || null}
          onChange={(value) => setValue('warehouseId', value ?? '')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <NumberInput label="Qty" min={0.001} value={quantity} onChange={(value) => setValue('quantity', Number(value) || 0)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <NumberInput label="Rate" min={0} value={rate} onChange={(value) => setValue('rate', Number(value) || 0)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <NumberInput label="VAT %" min={0} value={vatRate} onChange={(value) => setValue('vatRate', Number(value) || 0)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label={kind === 'purchase' ? 'Payable A/C' : 'Receivable A/C'}
          data={(kind === 'purchase' ? liabilityAccounts : assetAccounts).map((account) => ({
            value: account.id,
            label: `${account.code} - ${account.name}`,
          }))}
          value={
            kind === 'purchase'
              ? payableAccountId || defaultPayableAccountId || null
              : receivableAccountId || defaultReceivableAccountId || null
          }
          onChange={(value) => setValue(kind === 'purchase' ? 'payableAccountId' : 'receivableAccountId', value ?? '')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label={kind === 'purchase' ? 'Purchase A/C' : 'Sales A/C'}
          data={(kind === 'purchase' ? expenseAccounts : incomeAccounts).map((account) => ({
            value: account.id,
            label: `${account.code} - ${account.name}`,
          }))}
          value={
            kind === 'purchase'
              ? purchaseAccountId || defaultPurchaseAccountId || null
              : salesAccountId || defaultSalesAccountId || null
          }
          onChange={(value) => setValue(kind === 'purchase' ? 'purchaseAccountId' : 'salesAccountId', value ?? '')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label={kind === 'purchase' ? 'VAT Receivable A/C' : 'VAT Payable A/C'}
          data={(kind === 'purchase' ? assetAccounts : liabilityAccounts).map((account) => ({
            value: account.id,
            label: `${account.code} - ${account.name}`,
          }))}
          value={
            kind === 'purchase'
              ? vatReceivableAccountId || defaultVatReceivableAccountId || null
              : vatPayableAccountId || defaultVatPayableAccountId || null
          }
          onChange={(value) => setValue(kind === 'purchase' ? 'vatReceivableAccountId' : 'vatPayableAccountId', value ?? '')}
        />
      </Grid.Col>
    </Grid>
  );
}

function SettlementFields() {
  const { register, setValue, watch } = useFormContext<SettlementFormValue>();
  const calendarMode = useErpStore((state) => state.company.calendarMode);
  const tenantId = useErpStore((state) => state.company.tenantId);
  const { data } = useAccountingDashboard(tenantId, useErpStore.getState().company.fiscalYearId);
  const activeWorkflow = useErpStore((state) => state.ui.activeWorkflow);
  const dateAd = watch('dateAd');
  const kind = watch('kind') ?? (activeWorkflow === 'payment' ? 'payment' : 'receipt');
  const voucherNo = watch('voucherNo');
  const activeAccounts = data?.accounts.filter((account) => account.active) ?? [];
  const assetAccounts = activeAccounts.filter((account) => account.type === 'ASSET');
  const liabilityAccounts = activeAccounts.filter((account) => account.type === 'LIABILITY');
  const cashAccount = watch('cashAccount');
  const partyAccount = watch('partyAccount');
  const amount = watch('amount');
  const defaultCashAccount = findAccountId(assetAccounts, ['cash', 'bank']);
  const defaultPartyAccount =
    kind === 'payment'
      ? findAccountId(liabilityAccounts, ['payable', 'vendor', 'creditor'])
      : findAccountId(assetAccounts, ['receivable', 'customer', 'debtor'], 1);
  const voucherPrefix = kind === 'payment' ? 'PAY-' : 'R-';
  const otherVoucherPrefix = kind === 'payment' ? 'R-' : 'PAY-';
  const existingVoucherNos =
    kind === 'payment'
      ? (data?.payments ?? []).map((payment) => payment.voucherNo)
      : (data?.receipts ?? []).map((receipt) => receipt.voucherNo);
  const defaultVoucherNo = nextDocumentNumber(voucherPrefix, existingVoucherNos);
  const hasCashAccount = assetAccounts.some((account) => account.id === cashAccount);
  const hasPartyAccount = (kind === 'payment' ? liabilityAccounts : assetAccounts).some((account) => account.id === partyAccount);

  useEffect(() => {
    setValue('kind', kind, { shouldValidate: true });
    if (!dateAd) setValue('dateAd', todayAd(), { shouldValidate: true });
    if (!voucherNo || voucherNo.startsWith(otherVoucherPrefix)) {
      setValue('voucherNo', defaultVoucherNo, { shouldValidate: true });
    }
    if (defaultCashAccount && !hasCashAccount) setValue('cashAccount', defaultCashAccount, { shouldValidate: true });
    if (defaultPartyAccount && !hasPartyAccount) setValue('partyAccount', defaultPartyAccount, { shouldValidate: true });
  }, [
    dateAd,
    defaultCashAccount,
    defaultPartyAccount,
    defaultVoucherNo,
    hasCashAccount,
    hasPartyAccount,
    kind,
    otherVoucherPrefix,
    setValue,
    voucherNo,
  ]);

  return (
    <Grid>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label="Voucher type"
          data={[
            { value: 'receipt', label: 'Receipt' },
            { value: 'payment', label: 'Payment' },
          ]}
          value={kind ?? 'receipt'}
          onChange={(value) => setValue('kind', (value as SettlementFormValue['kind']) ?? 'receipt')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <TextInput label="Voucher no." {...register('voucherNo')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 6 }}>
        <BsAdDatePicker label="Voucher date" value={dateAd} bsValue="2083-04-01" mode={calendarMode} onChange={(next) => setValue('dateAd', next)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label="Cash / bank A/C"
          data={assetAccounts.map((account) => ({ value: account.id, label: `${account.code} - ${account.name}` }))}
          value={cashAccount || defaultCashAccount || null}
          onChange={(value) => setValue('cashAccount', value ?? '')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label={kind === 'payment' ? 'Payable A/C' : 'Receivable A/C'}
          data={(kind === 'payment' ? liabilityAccounts : assetAccounts).map((account) => ({
            value: account.id,
            label: `${account.code} - ${account.name}`,
          }))}
          value={partyAccount || defaultPartyAccount || null}
          onChange={(value) => setValue('partyAccount', value ?? '')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <NumberInput label="Amount" min={0.01} value={amount} onChange={(value) => setValue('amount', Number(value) || 0)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <TextInput label="Narration" {...register('narration')} />
      </Grid.Col>
    </Grid>
  );
}

function JournalFields() {
  const { register, setValue, watch } = useFormContext<JournalFormValue>();
  const calendarMode = useErpStore((state) => state.company.calendarMode);
  const tenantId = useErpStore((state) => state.company.tenantId);
  const { data } = useAccountingDashboard(tenantId, useErpStore.getState().company.fiscalYearId);
  const dateAd = watch('dateAd');
  const voucherNo = watch('voucherNo');
  const activeAccounts = data?.accounts.filter((account) => account.active) ?? [];
  const accountOptions = activeAccounts.map((account) => ({ value: account.id, label: `${account.code} - ${account.name}` }));
  const debitAccount = watch('debitAccount');
  const creditAccount = watch('creditAccount');
  const amount = watch('amount');
  const defaultDebitAccount = activeAccounts[0]?.id ?? '';
  const defaultCreditAccount = activeAccounts.find((account) => account.id !== defaultDebitAccount)?.id ?? '';
  const defaultVoucherNo = nextDocumentNumber('JV-', data?.journals.map((journal) => journal.voucherNo) ?? []);

  useEffect(() => {
    if (!dateAd) setValue('dateAd', todayAd(), { shouldValidate: true });
    if (!voucherNo) setValue('voucherNo', defaultVoucherNo, { shouldValidate: true });
    if (defaultDebitAccount && !debitAccount) setValue('debitAccount', defaultDebitAccount, { shouldValidate: true });
    if (defaultCreditAccount && !creditAccount) setValue('creditAccount', defaultCreditAccount, { shouldValidate: true });
  }, [creditAccount, dateAd, debitAccount, defaultCreditAccount, defaultDebitAccount, defaultVoucherNo, setValue, voucherNo]);

  return (
    <Grid>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <TextInput label="Voucher no." {...register('voucherNo')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 6 }}>
        <BsAdDatePicker label="Journal date" value={dateAd} bsValue="2083-04-01" mode={calendarMode} onChange={(next) => setValue('dateAd', next)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <NumberInput label="Amount" min={0.01} value={amount} onChange={(value) => setValue('amount', Number(value) || 0)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label="Debit A/C"
          data={accountOptions}
          value={debitAccount || defaultDebitAccount || null}
          onChange={(value) => setValue('debitAccount', value ?? '')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label="Credit A/C"
          data={accountOptions}
          value={creditAccount || defaultCreditAccount || null}
          onChange={(value) => setValue('creditAccount', value ?? '')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <TextInput label="Narration" {...register('narration')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <TextInput label="Memo" {...register('memo')} />
      </Grid.Col>
    </Grid>
  );
}

export function AccountingDashboard() {
  const tenantId = useErpStore((state) => state.company.tenantId);
  const fiscalYearId = useErpStore((state) => state.company.fiscalYearId);
  const activeWorkflow = useErpStore((state) => state.ui.activeWorkflow);
  const { data, error, isLoading, refetch } = useAccountingDashboard(tenantId, fiscalYearId);
  const [ledgerAccountId, setLedgerAccountId] = useState('');
  const ledgerAccountOptions =
    data?.accounts.filter((account) => account.active).map((account) => ({ value: account.id, label: `${account.code} - ${account.name}` })) ?? [];
  const defaultLedgerAccountId = ledgerAccountOptions[0]?.value ?? '';
  const ledgerQuery = useQuery({
    queryKey: ['general-ledger', tenantId, fiscalYearId, ledgerAccountId],
    enabled: Boolean(tenantId && fiscalYearId && ledgerAccountId),
    queryFn: () =>
      erpFetch<GeneralLedgerLine[]>(
        `/api/accounting/general-ledger?tenantId=${encodeURIComponent(tenantId)}&fiscalYearId=${encodeURIComponent(
          fiscalYearId,
        )}&accountId=${encodeURIComponent(ledgerAccountId)}`,
      ),
  });

  useEffect(() => {
    if (defaultLedgerAccountId && !ledgerAccountId) setLedgerAccountId(defaultLedgerAccountId);
  }, [defaultLedgerAccountId, ledgerAccountId]);

  const postMutation = useMutation({
    mutationFn: ({ path, body }: { path: string; body: unknown }) =>
      erpFetch(path, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: async () => {
      notifications.show({ color: 'teal', title: 'Posted', message: 'Voucher posted successfully' });
      await refetch();
      if (ledgerAccountId) await ledgerQuery.refetch();
    },
    onError: (postError) => {
      const statusPrefix = postError instanceof ApiError ? `HTTP ${postError.status}: ` : '';
      notifications.show({
        color: 'red',
        title: 'Unable to post',
        message: postError instanceof Error ? `${statusPrefix}${postError.message}` : 'Posting failed',
      });
    },
  });
  const ensurePostingContext = () => {
    if (tenantId && fiscalYearId) return true;
    notifications.show({
      color: 'yellow',
      title: 'Company context required',
      message: 'Select a company and fiscal year before posting vouchers.',
    });
    return false;
  };
  const onSubmit: SubmitHandler<InvoiceFormValue> = (values) => {
    if (!ensurePostingContext()) return;

    const common = {
      tenantId,
      fiscalYearId,
      invoiceNo: values.invoiceNo,
      dateAd: values.dateAd,
      warehouseId: values.warehouseId,
      items: [{ itemId: values.itemId, quantity: values.quantity, rate: values.rate, vatRate: values.vatRate }],
    };
    if (values.kind === 'purchase') {
      postMutation.mutate({
        path: '/api/accounting/purchase-invoices',
        body: {
          ...common,
          vendorId: values.partyId,
          payableAccountId: values.payableAccountId,
          purchaseAccountId: values.purchaseAccountId,
          vatReceivableAccountId: values.vatReceivableAccountId,
        },
      });
      return;
    }
    postMutation.mutate({
      path: '/api/accounting/sales-invoices',
      body: {
        ...common,
        customerId: values.partyId,
        receivableAccountId: values.receivableAccountId,
        salesAccountId: values.salesAccountId,
        vatPayableAccountId: values.vatPayableAccountId,
      },
    });
  };
  const onSettlementSubmit: SubmitHandler<SettlementFormValue> = (values) => {
    if (!ensurePostingContext()) return;

    postMutation.mutate({
      path: values.kind === 'payment' ? '/api/accounting/payments' : '/api/accounting/receipts',
      body:
        values.kind === 'payment'
          ? {
              tenantId,
              fiscalYearId,
              voucherNo: values.voucherNo,
              dateAd: values.dateAd,
              amount: values.amount,
              cashAccountId: values.cashAccount,
              payableAccountId: values.partyAccount,
              narration: values.narration,
            }
          : {
              tenantId,
              fiscalYearId,
              voucherNo: values.voucherNo,
              dateAd: values.dateAd,
              amount: values.amount,
              cashAccountId: values.cashAccount,
              receivableAccountId: values.partyAccount,
              narration: values.narration,
            },
    });
  };
  const onJournalSubmit: SubmitHandler<JournalFormValue> = (values) => {
    if (!ensurePostingContext()) return;

    postMutation.mutate({
      path: '/api/accounting/journals',
      body: {
        tenantId,
        fiscalYearId,
        voucherNo: values.voucherNo,
        dateAd: values.dateAd,
        narration: values.narration,
        lines: [
          { debitAccountId: values.debitAccount, debit: values.amount, credit: 0, memo: values.memo },
          { creditAccountId: values.creditAccount, debit: 0, credit: values.amount, memo: values.memo },
        ],
      },
    });
  };

  const salesTotal = data?.salesInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0) ?? 0;
  const purchaseTotal = data?.purchaseInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0) ?? 0;
  const vatPayable =
    (data?.salesVatBook.reduce((sum, row) => sum + row.vatAmount, 0) ?? 0) -
    (data?.purchaseVatBook.reduce((sum, row) => sum + row.vatAmount, 0) ?? 0);
  const netProfit = data?.financialStatements?.profitAndLoss.totals.netProfit ?? 0;
  const balanceSheetDifference =
    (data?.financialStatements?.balanceSheet.totals.assets ?? 0) -
    (data?.financialStatements?.balanceSheet.totals.liabilitiesAndEquity ?? 0);
  const reportFileName = (report: string) => `nepal-erp-${report}-${todayAd()}.csv`;

  return (
    <Stack id="accounting" gap="md">
      <Group justify="space-between">
        <div>
          <Title order={2}>Accounting</Title>
          <Text c="dimmed">Voucher entry, invoicing, VAT books, ledgers, and financial reports.</Text>
        </div>
        <Group>
          <Button variant="light" onClick={() => openWorkflow('sales')}>Sales</Button>
          <Button variant="light" onClick={() => openWorkflow('purchase')}>Purchase</Button>
          <Button variant="light" onClick={() => openWorkflow('receipt')}>Receipt</Button>
          <Button variant="light" onClick={() => openWorkflow('payment')}>Payment</Button>
          <Button variant="light" onClick={() => openWorkflow('journal')}>Journal</Button>
          <Button onClick={() => refetch()}>Refresh</Button>
        </Group>
      </Group>

      {!tenantId ? <Alert color="yellow">Select or load a company before viewing accounting data.</Alert> : null}
      {error ? (
        <Alert color="red" title="Unable to load accounting data">
          {error instanceof Error ? error.message : 'Accounting request failed'}
        </Alert>
      ) : null}

      <SimpleGrid cols={{ base: 1, sm: 5 }}>
        <Card withBorder radius="md">
          <Text c="dimmed">Sales Register</Text>
          <Title order={3}>NPR {money(salesTotal)}</Title>
        </Card>
        <Card withBorder radius="md">
          <Text c="dimmed">Purchase Register</Text>
          <Title order={3}>NPR {money(purchaseTotal)}</Title>
        </Card>
        <Card withBorder radius="md">
          <Text c="dimmed">Net VAT</Text>
          <Title order={3}>NPR {money(vatPayable)}</Title>
        </Card>
        <Card withBorder radius="md">
          <Text c="dimmed">Net Profit</Text>
          <Title order={3}>NPR {money(netProfit)}</Title>
        </Card>
        <Card withBorder radius="md">
          <Text c="dimmed">B/S Difference</Text>
          <Title order={3}>NPR {money(balanceSheetDifference)}</Title>
        </Card>
      </SimpleGrid>

      <div id="invoice-workflow">
        <FormShell
          key={activeWorkflow === 'purchase' ? 'purchase-invoice' : 'sales-invoice'}
          schema={invoiceSchema}
          defaultValues={{
            invoiceNo: '',
            kind: activeWorkflow === 'purchase' ? 'purchase' : 'sales',
            dateAd: todayAd(),
            partyId: '',
            itemId: '',
            warehouseId: '',
            receivableAccountId: '',
            salesAccountId: '',
            vatPayableAccountId: '',
            payableAccountId: '',
            purchaseAccountId: '',
            vatReceivableAccountId: '',
            quantity: 1,
            rate: 0,
            vatRate: 13,
          }}
          submitLabel={
            postMutation.isPending
              ? 'Posting...'
              : activeWorkflow === 'purchase'
                ? 'Post Purchase Invoice'
                : 'Post Sales Invoice'
          }
          isSubmitting={postMutation.isPending}
          workflowId={activeWorkflow === 'purchase' ? 'purchase' : 'sales'}
          onSubmit={onSubmit}
        >
          <InvoiceFields />
        </FormShell>
      </div>

      <div id="settlement-workflow">
        <FormShell
          key={activeWorkflow === 'payment' ? 'payment-voucher' : 'receipt-voucher'}
          schema={settlementSchema}
          defaultValues={{
            kind: activeWorkflow === 'payment' ? 'payment' : 'receipt',
            voucherNo: '',
            dateAd: todayAd(),
            cashAccount: '',
            partyAccount: '',
            amount: 0,
            narration: '',
          }}
          submitLabel={
            postMutation.isPending ? 'Posting...' : activeWorkflow === 'payment' ? 'Post Payment Voucher' : 'Post Receipt'
          }
          isSubmitting={postMutation.isPending}
          workflowId={activeWorkflow === 'payment' ? 'payment' : 'receipt'}
          onSubmit={onSettlementSubmit}
        >
          <SettlementFields />
        </FormShell>
      </div>

      <div id="journal-workflow">
        <FormShell
          schema={journalSchema}
          defaultValues={{
            voucherNo: '',
            dateAd: todayAd(),
            debitAccount: '',
            creditAccount: '',
            amount: 0,
            narration: '',
            memo: '',
          }}
          submitLabel={
            postMutation.isPending ? 'Posting...' : activeWorkflow === 'contra' ? 'Post Contra Voucher' : 'Post Journal Voucher'
          }
          isSubmitting={postMutation.isPending}
          workflowId={activeWorkflow === 'contra' ? 'contra' : 'journal'}
          onSubmit={onJournalSubmit}
        >
          <JournalFields />
        </FormShell>
      </div>

      <Card withBorder radius="md" id="reports">
        <Group justify="space-between" mb="md">
          <div>
            <Title order={3}>Accounting Reports</Title>
            <Text size="sm" c="dimmed">AG Grid reports backed by live API data.</Text>
          </div>
          <Group>
            <Select
              searchable
              clearable={false}
              label="Ledger account"
              data={ledgerAccountOptions}
              value={ledgerAccountId || defaultLedgerAccountId || null}
              onChange={(value) => setLedgerAccountId(value ?? '')}
            />
            {isLoading || ledgerQuery.isLoading ? <Loader size="sm" /> : null}
          </Group>
        </Group>

        <Tabs defaultValue="sales">
          <Tabs.List>
            <Tabs.Tab value="sales">Sales Register</Tabs.Tab>
            <Tabs.Tab value="purchases">Purchase Register</Tabs.Tab>
            <Tabs.Tab value="journals">Journal Register</Tabs.Tab>
            <Tabs.Tab value="receipts">Receipts</Tabs.Tab>
            <Tabs.Tab value="payments">Payments</Tabs.Tab>
            <Tabs.Tab value="cash-book">Cash Book</Tabs.Tab>
            <Tabs.Tab value="general-ledger">General Ledger</Tabs.Tab>
            <Tabs.Tab value="trial">Trial Balance</Tabs.Tab>
            <Tabs.Tab value="profit-loss">Profit & Loss</Tabs.Tab>
            <Tabs.Tab value="balance-sheet">Balance Sheet</Tabs.Tab>
            <Tabs.Tab value="sales-vat">VAT Sales Book</Tabs.Tab>
            <Tabs.Tab value="purchase-vat">VAT Purchase Book</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="sales" pt="md">
            <AgGridTable rows={data?.salesInvoices ?? []} columns={salesColumns} exportFileName={reportFileName('sales-register')} />
          </Tabs.Panel>
          <Tabs.Panel value="purchases" pt="md">
            <AgGridTable rows={data?.purchaseInvoices ?? []} columns={purchaseColumns} exportFileName={reportFileName('purchase-register')} />
          </Tabs.Panel>
          <Tabs.Panel value="journals" pt="md">
            <AgGridTable rows={data?.journals ?? []} columns={journalColumns} exportFileName={reportFileName('journal-register')} />
          </Tabs.Panel>
          <Tabs.Panel value="receipts" pt="md">
            <AgGridTable rows={data?.receipts ?? []} columns={settlementColumns} exportFileName={reportFileName('receipts')} />
          </Tabs.Panel>
          <Tabs.Panel value="payments" pt="md">
            <AgGridTable rows={data?.payments ?? []} columns={settlementColumns} exportFileName={reportFileName('payments')} />
          </Tabs.Panel>
          <Tabs.Panel value="cash-book" pt="md">
            <AgGridTable rows={data?.cashBook ?? []} columns={cashBookColumns} exportFileName={reportFileName('cash-book')} />
          </Tabs.Panel>
          <Tabs.Panel value="general-ledger" pt="md">
            <AgGridTable rows={ledgerQuery.data ?? []} columns={ledgerColumns} exportFileName={reportFileName('general-ledger')} />
          </Tabs.Panel>
          <Tabs.Panel value="trial" pt="md">
            <AgGridTable rows={data?.trialBalance ?? []} columns={trialColumns} exportFileName={reportFileName('trial-balance')} />
          </Tabs.Panel>
          <Tabs.Panel value="profit-loss" pt="md">
            <AgGridTable rows={data?.financialStatements?.profitAndLoss.rows ?? []} columns={statementColumns} exportFileName={reportFileName('profit-loss')} />
          </Tabs.Panel>
          <Tabs.Panel value="balance-sheet" pt="md">
            <AgGridTable rows={data?.financialStatements?.balanceSheet.rows ?? []} columns={statementColumns} exportFileName={reportFileName('balance-sheet')} />
          </Tabs.Panel>
          <Tabs.Panel value="sales-vat" pt="md">
            <AgGridTable rows={data?.salesVatBook ?? []} columns={vatColumns} exportFileName={reportFileName('vat-sales-book')} />
          </Tabs.Panel>
          <Tabs.Panel value="purchase-vat" pt="md">
            <AgGridTable rows={data?.purchaseVatBook ?? []} columns={vatColumns} exportFileName={reportFileName('vat-purchase-book')} />
          </Tabs.Panel>
        </Tabs>
      </Card>
    </Stack>
  );
}
