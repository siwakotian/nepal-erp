'use client';

import { useQuery } from '@tanstack/react-query';
import {
  CashBookLine,
  ChartAccount,
  FinancialStatements,
  InventoryItem,
  JournalRegisterEntry,
  Party,
  PurchaseInvoice,
  SalesInvoice,
  SettlementVoucher,
  TrialBalanceRow,
  VatBookRow,
  Warehouse,
} from '../../lib/api';
import { erpFetch } from '../../services/api-client';

export interface AccountingDashboardData {
  accounts: ChartAccount[];
  customers: Party[];
  vendors: Party[];
  items: InventoryItem[];
  warehouses: Warehouse[];
  journals: JournalRegisterEntry[];
  salesInvoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
  receipts: SettlementVoucher[];
  payments: SettlementVoucher[];
  cashBook: CashBookLine[];
  financialStatements: FinancialStatements | null;
  salesVatBook: VatBookRow[];
  purchaseVatBook: VatBookRow[];
  trialBalance: TrialBalanceRow[];
}

function tenantQuery(tenantId: string) {
  return `tenantId=${encodeURIComponent(tenantId)}`;
}

function fiscalQuery(tenantId: string, fiscalYearId: string) {
  return `${tenantQuery(tenantId)}&fiscalYearId=${encodeURIComponent(fiscalYearId)}`;
}

export function useAccountingDashboard(tenantId: string, fiscalYearId: string) {
  return useQuery({
    queryKey: ['accounting-dashboard', tenantId, fiscalYearId],
    enabled: Boolean(tenantId),
    queryFn: async (): Promise<AccountingDashboardData> => {
      const [
        accounts,
        customers,
        vendors,
        items,
        warehouses,
        journals,
        salesInvoices,
        purchaseInvoices,
        receipts,
        payments,
        cashBook,
        financialStatements,
        salesVatBook,
        purchaseVatBook,
        trialBalance,
      ] =
        await Promise.all([
          erpFetch<ChartAccount[]>(`/api/accounting/chart-of-accounts?${tenantQuery(tenantId)}`),
          erpFetch<Party[]>(`/api/accounting/customers?${tenantQuery(tenantId)}`),
          erpFetch<Party[]>(`/api/accounting/vendors?${tenantQuery(tenantId)}`),
          erpFetch<InventoryItem[]>(`/api/inventory/items?${tenantQuery(tenantId)}`),
          erpFetch<Warehouse[]>(`/api/inventory/warehouses?${tenantQuery(tenantId)}`),
          erpFetch<JournalRegisterEntry[]>(
            `/api/accounting/journals?${fiscalYearId ? fiscalQuery(tenantId, fiscalYearId) : tenantQuery(tenantId)}`,
          ),
          erpFetch<SalesInvoice[]>(`/api/accounting/sales-invoices?${tenantQuery(tenantId)}`),
          erpFetch<PurchaseInvoice[]>(`/api/accounting/purchase-invoices?${tenantQuery(tenantId)}`),
          erpFetch<SettlementVoucher[]>(`/api/accounting/receipts?${tenantQuery(tenantId)}`),
          erpFetch<SettlementVoucher[]>(`/api/accounting/payments?${tenantQuery(tenantId)}`),
          erpFetch<CashBookLine[]>(
            `/api/accounting/cash-book?${fiscalYearId ? fiscalQuery(tenantId, fiscalYearId) : tenantQuery(tenantId)}`,
          ),
          fiscalYearId
            ? erpFetch<FinancialStatements>(`/api/accounting/financial-statements?${fiscalQuery(tenantId, fiscalYearId)}`)
            : Promise.resolve(null),
          erpFetch<VatBookRow[]>(`/api/accounting/vat-book/sales?${tenantQuery(tenantId)}`),
          erpFetch<VatBookRow[]>(`/api/accounting/vat-book/purchases?${tenantQuery(tenantId)}`),
          fiscalYearId
            ? erpFetch<TrialBalanceRow[]>(`/api/accounting/trial-balance?${fiscalQuery(tenantId, fiscalYearId)}`)
            : Promise.resolve([] as TrialBalanceRow[]),
        ]);

      return {
        accounts,
        customers,
        vendors,
        items,
        warehouses,
        journals,
        salesInvoices,
        purchaseInvoices,
        receipts,
        payments,
        cashBook,
        financialStatements,
        salesVatBook,
        purchaseVatBook,
        trialBalance,
      };
    },
  });
}
