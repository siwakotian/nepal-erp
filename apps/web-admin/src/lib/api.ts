export interface AuthUser {
  sub: string;
  tenantId?: string;
  email: string;
  isSuperadmin: boolean;
  permissions: string[];
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface LicensePlan {
  id: string;
  name: string;
  userLimit: number;
  branchLimit: number;
  posTerminalLimit: number;
  gracePeriodDays: number;
}

export interface TenantLicense {
  id: string;
  status: string;
  expiresAt: string;
  plan: LicensePlan;
}

export interface TenantModule {
  id: string;
  enabled: boolean;
  expiresAt?: string | null;
  module: {
    key: string;
    name: string;
    category: string;
    defaultEnabled: boolean;
  };
}

export interface Tenant {
  id: string;
  name: string;
  legalName?: string | null;
  panVatNumber?: string | null;
  status: string;
  defaultCalendar: string;
  defaultFiscalYearId?: string | null;
  branches: Array<{ id: string; name: string; code: string; address?: string | null; active: boolean }>;
  tenantModules: TenantModule[];
  licenses: TenantLicense[];
}

export interface FiscalYear {
  id: string;
  tenantId: string;
  label: string;
  startAd: string;
  endAd: string;
  startBs: string;
  endBs: string;
  closed: boolean;
}

export interface ModuleCatalogItem {
  id: string;
  key: string;
  name: string;
  category: string;
  defaultEnabled: boolean;
}

export interface ChartAccount {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
  active: boolean;
  parentId?: string | null;
}

export interface InventoryItem {
  id: string;
  tenantId: string;
  sku: string;
  name: string;
  unit: string;
  saleRate: string;
  purchaseRate: string;
  vatRate: string;
  active: boolean;
}

export interface Warehouse {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  active: boolean;
}

export interface Party {
  id: string;
  tenantId: string;
  name: string;
  panVatNo?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface InvoiceLine {
  id: string;
  quantity: string;
  rate: string;
  vatRate: string;
  amount: string;
  item: InventoryItem;
}

export interface SalesInvoice {
  id: string;
  invoiceNo: string;
  dateAd: string;
  dateBs?: string | null;
  subtotal: string;
  vatAmount: string;
  total: string;
  status: string;
  customer: Party;
  items: InvoiceLine[];
}

export interface PurchaseInvoice {
  id: string;
  invoiceNo: string;
  dateAd: string;
  dateBs?: string | null;
  subtotal: string;
  vatAmount: string;
  total: string;
  status: string;
  vendor: Party;
  items: InvoiceLine[];
}

export interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: ChartAccount['type'];
  debit: number;
  credit: number;
  balance: number;
}

export interface FinancialStatementRow extends TrialBalanceRow {
  amount: number;
}

export interface FinancialStatements {
  profitAndLoss: {
    rows: FinancialStatementRow[];
    totals: {
      income: number;
      expense: number;
      netProfit: number;
    };
  };
  balanceSheet: {
    rows: FinancialStatementRow[];
    totals: {
      assets: number;
      liabilities: number;
      equity: number;
      retainedEarnings: number;
      liabilitiesAndEquity: number;
    };
  };
}

export interface GeneralLedgerLine {
  id: string;
  journalEntryId: string;
  voucherNo: string;
  dateAd: string;
  dateBs?: string | null;
  source: string;
  narration?: string | null;
  memo?: string | null;
  debit: number;
  credit: number;
  balance: number;
  oppositeAccount?: { id: string; code: string; name: string } | null;
}

export interface JournalRegisterEntry {
  id: string;
  voucherNo: string;
  dateAd: string;
  dateBs?: string | null;
  source: string;
  narration?: string | null;
  posted: boolean;
  debit: number;
  credit: number;
  lines: Array<{
    id: string;
    debit: number;
    credit: number;
    memo?: string | null;
    account?: { id: string; code: string; name: string } | null;
  }>;
}

export interface CashBookLine {
  id: string;
  journalEntryId: string;
  voucherNo: string;
  dateAd: string;
  dateBs?: string | null;
  source: string;
  narration?: string | null;
  account?: { id: string; code: string; name: string } | null;
  receipt: number;
  payment: number;
  balance: number;
}

export interface SettlementVoucher {
  id: string;
  voucherNo: string;
  dateAd: string;
  dateBs?: string | null;
  amount: string;
  narration?: string | null;
}

export interface VatBookRow {
  invoiceId: string;
  invoiceNo: string;
  dateAd: string;
  dateBs?: string | null;
  partyName: string;
  panVatNo?: string | null;
  taxableAmount: number;
  vatAmount: number;
  total: number;
  status: string;
}

export interface StockMovement {
  id: string;
  tenantId: string;
  itemId: string;
  warehouseId: string;
  type: string;
  quantity: number;
  balance: number;
  reference?: string | null;
  dateAd: string;
  dateBs?: string | null;
  item: InventoryItem;
  warehouse: Warehouse;
}

export interface StockValuationRow {
  itemId: string;
  sku: string;
  name: string;
  unit: string;
  quantity: number;
  purchaseRate: number;
  value: number;
}

export interface WarehouseStockRow {
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
}

export interface PosTerminal {
  id: string;
  tenantId: string;
  terminalId: string;
  active: boolean;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface Role {
  id: string;
  tenantId?: string | null;
  name: string;
  description?: string | null;
  system: boolean;
  permissions?: Array<{ permission: { key: string } }>;
}

export interface Permission {
  id: string;
  key: string;
  description?: string | null;
}

export interface TenantUser {
  id: string;
  tenantId?: string | null;
  email: string;
  fullName: string;
  active: boolean;
  isSuperadmin: boolean;
  createdAt: string;
  userRoles: Array<{ role: Role }>;
}

export interface AuditLogEntry {
  id: string;
  tenantId?: string | null;
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: unknown;
  ipAddress?: string | null;
  createdAt: string;
  tenant?: { id: string; name: string } | null;
  user?: { id: string; email: string; fullName: string } | null;
}

export function apiBaseUrl() {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:3001`;
  }
  return 'http://localhost:3001';
}

export async function apiRequest<T>(path: string, token?: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    if (response.status === 401) throw new Error('Unauthorized');
    const body = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message);
  }

  return response.json() as Promise<T>;
}
