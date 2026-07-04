'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ChartAccount,
  JournalRegisterEntry,
  PurchaseInvoice,
  SalesInvoice,
  TrialBalanceRow,
  VatBookRow,
} from '../../lib/api';
import { erpFetch } from '../../services/api-client';

export interface AccountingDashboardData {
  accounts: ChartAccount[];
  journals: JournalRegisterEntry[];
  salesInvoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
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
      const [accounts, journals, salesInvoices, purchaseInvoices, salesVatBook, purchaseVatBook, trialBalance] =
        await Promise.all([
          erpFetch<ChartAccount[]>(`/api/accounting/chart-of-accounts?${tenantQuery(tenantId)}`),
          erpFetch<JournalRegisterEntry[]>(
            `/api/accounting/journals?${fiscalYearId ? fiscalQuery(tenantId, fiscalYearId) : tenantQuery(tenantId)}`,
          ),
          erpFetch<SalesInvoice[]>(`/api/accounting/sales-invoices?${tenantQuery(tenantId)}`),
          erpFetch<PurchaseInvoice[]>(`/api/accounting/purchase-invoices?${tenantQuery(tenantId)}`),
          erpFetch<VatBookRow[]>(`/api/accounting/vat-book/sales?${tenantQuery(tenantId)}`),
          erpFetch<VatBookRow[]>(`/api/accounting/vat-book/purchases?${tenantQuery(tenantId)}`),
          fiscalYearId
            ? erpFetch<TrialBalanceRow[]>(`/api/accounting/trial-balance?${fiscalQuery(tenantId, fiscalYearId)}`)
            : Promise.resolve([] as TrialBalanceRow[]),
        ]);

      return {
        accounts,
        journals,
        salesInvoices,
        purchaseInvoices,
        salesVatBook,
        purchaseVatBook,
        trialBalance,
      };
    },
  });
}
