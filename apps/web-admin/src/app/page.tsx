'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, CalendarDays, LogOut, PackageCheck, ReceiptText, RefreshCw, ShieldCheck } from 'lucide-react';
import { useKeyboardShortcuts } from '../hooks/use-keyboard-shortcuts';
import {
  apiBaseUrl,
  apiRequest,
  AuditLogEntry,
  CashBookLine,
  ChartAccount,
  FinancialStatements,
  FiscalYear,
  GeneralLedgerLine,
  InventoryItem,
  JournalRegisterEntry,
  LicensePlan,
  LoginResponse,
  ModuleCatalogItem,
  Party,
  Permission,
  PosTerminal,
  PurchaseInvoice,
  Role,
  SalesInvoice,
  SettlementVoucher,
  StockMovement,
  StockValuationRow,
  Tenant,
  TenantUser,
  TrialBalanceRow,
  VatBookRow,
  Warehouse,
  WarehouseStockRow,
} from '../lib/api';
import { formatDualDate } from '../lib/calendar';

interface Session {
  token: string;
  email: string;
  isSuperadmin: boolean;
}

interface DashboardData {
  tenants: Tenant[];
  modules: ModuleCatalogItem[];
  plans: LicensePlan[];
}

const sessionKey = 'nepal-erp-session';

export default function Home() {
  const lastAction = useKeyboardShortcuts();
  const [mounted, setMounted] = useState(false);
  const [displayDate, setDisplayDate] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState('superadmin@local.erp');
  const [password, setPassword] = useState('ChangeMe123!');
  const [data, setData] = useState<DashboardData>({ tenants: [], modules: [], plans: [] });
  const [accounts, setAccounts] = useState<ChartAccount[]>([]);
  const [customers, setCustomers] = useState<Party[]>([]);
  const [vendors, setVendors] = useState<Party[]>([]);
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([]);
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>([]);
  const [receipts, setReceipts] = useState<SettlementVoucher[]>([]);
  const [payments, setPayments] = useState<SettlementVoucher[]>([]);
  const [salesVatBook, setSalesVatBook] = useState<VatBookRow[]>([]);
  const [purchaseVatBook, setPurchaseVatBook] = useState<VatBookRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [trialBalance, setTrialBalance] = useState<TrialBalanceRow[]>([]);
  const [financialStatements, setFinancialStatements] = useState<FinancialStatements | null>(null);
  const [generalLedger, setGeneralLedger] = useState<GeneralLedgerLine[]>([]);
  const [journalRegister, setJournalRegister] = useState<JournalRegisterEntry[]>([]);
  const [cashBook, setCashBook] = useState<CashBookLine[]>([]);
  const [tenantUsers, setTenantUsers] = useState<TenantUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [fiscalYears, setFiscalYears] = useState<FiscalYear[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [stockValuation, setStockValuation] = useState<StockValuationRow[]>([]);
  const [warehouseStock, setWarehouseStock] = useState<WarehouseStockRow[]>([]);
  const [posTerminals, setPosTerminals] = useState<PosTerminal[]>([]);
  const [stockLedgerFilter, setStockLedgerFilter] = useState({ itemId: '', warehouseId: '' });
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const today = '2026-07-02';
  const nextYear = '2027-07-02';
  const [tenantForm, setTenantForm] = useState({
    name: '',
    legalName: '',
    panVatNumber: '',
    defaultCalendar: 'BOTH',
    adminEmail: '',
    adminName: '',
    adminPassword: '',
  });
  const [branchForm, setBranchForm] = useState({
    name: '',
    code: '',
    address: '',
  });
  const [fiscalYearForm, setFiscalYearForm] = useState({
    label: '2083/84',
    startAd: '2026-07-17',
    endAd: '2027-07-16',
    startBs: '2083-04-01',
    endBs: '2084-03-31',
  });
  const [userForm, setUserForm] = useState({
    email: '',
    fullName: '',
    password: '',
    roleId: '',
  });
  const [userPasswordForm, setUserPasswordForm] = useState({
    userId: '',
    password: '',
  });
  const [roleForm, setRoleForm] = useState({
    name: '',
    description: '',
    permissionKeys: ['accounting.reports.read'],
  });
  const [licenseForm, setLicenseForm] = useState({
    planId: '',
    startsAt: today,
    expiresAt: nextYear,
  });
  const [accountForm, setAccountForm] = useState({
    code: '',
    name: '',
    type: 'ASSET',
  });
  const [ledgerAccountId, setLedgerAccountId] = useState('');
  const [partyForm, setPartyForm] = useState({
    kind: 'customer',
    name: '',
    panVatNo: '',
    address: '',
    phone: '',
    email: '',
  });
  const [itemForm, setItemForm] = useState({
    sku: '',
    name: '',
    unit: 'pcs',
    saleRate: '0',
    purchaseRate: '0',
    vatRate: '13',
  });
  const [warehouseForm, setWarehouseForm] = useState({
    code: '',
    name: '',
  });
  const [stockForm, setStockForm] = useState({
    itemId: '',
    warehouseId: '',
    quantity: '',
    dateAd: today,
    dateBs: '',
    reference: '',
  });
  const [stockTransferForm, setStockTransferForm] = useState({
    itemId: '',
    fromWarehouseId: '',
    toWarehouseId: '',
    quantity: '',
    dateAd: today,
    dateBs: '',
    reference: '',
  });
  const [invoiceForm, setInvoiceForm] = useState({
    kind: 'sales',
    invoiceNo: '',
    dateAd: today,
    dateBs: '',
    partyId: '',
    itemId: '',
    warehouseId: '',
    quantity: '1',
    rate: '',
    vatRate: '13',
    receivableAccountId: '',
    salesAccountId: '',
    vatPayableAccountId: '',
    payableAccountId: '',
    purchaseAccountId: '',
    vatReceivableAccountId: '',
  });
  const [settlementForm, setSettlementForm] = useState({
    kind: 'receipt',
    voucherNo: '',
    dateAd: today,
    dateBs: '',
    amount: '',
    cashAccountId: '',
    receivableAccountId: '',
    payableAccountId: '',
    narration: '',
  });
  const [journalForm, setJournalForm] = useState({
    voucherNo: '',
    dateAd: today,
    dateBs: '',
    debitAccountId: '',
    creditAccountId: '',
    amount: '',
    narration: '',
    memo: '',
  });
  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setMounted(true);
    setDisplayDate(formatDualDate(new Date(), '2083-03-18'));
    const stored = window.localStorage.getItem(sessionKey);
    if (stored) setSession(JSON.parse(stored) as Session);
  }, []);

  const selectedTenant = data.tenants.find((tenant) => tenant.id === selectedTenantId) ?? data.tenants[0];
  const canManageCompanies = Boolean(session?.isSuperadmin);
  const defaultFiscalYear = fiscalYears.find((year) => year.id === selectedTenant?.defaultFiscalYearId);
  const activeLicense = selectedTenant?.licenses?.[0];
  const selectedLicensePlan = data.plans.find((plan) => plan.id === licenseForm.planId);
  const activeBranchCount = selectedTenant?.branches?.filter((branch) => branch.active).length ?? 0;
  const branchLimit = activeLicense?.plan?.branchLimit;
  const branchLimitReached = typeof branchLimit === 'number' && activeBranchCount >= branchLimit;
  const activeUserCount = tenantUsers.filter((user) => user.active && !user.isSuperadmin).length;
  const userLimit = activeLicense?.plan?.userLimit;
  const userLimitReached = typeof userLimit === 'number' && activeUserCount >= userLimit;
  const activePosTerminalCount = posTerminals.filter((terminal) => terminal.active).length;
  const posTerminalLimit = activeLicense?.plan?.posTerminalLimit;
  const posTerminalLimitReached = typeof posTerminalLimit === 'number' && activePosTerminalCount >= posTerminalLimit;
  const assetAccounts = accounts.filter((account) => account.type === 'ASSET' && account.active);
  const liabilityAccounts = accounts.filter((account) => account.type === 'LIABILITY' && account.active);
  const incomeAccounts = accounts.filter((account) => account.type === 'INCOME' && account.active);
  const expenseAccounts = accounts.filter((account) => account.type === 'EXPENSE' && account.active);
  const activeItems = items.filter((item) => item.active);
  const activeWarehouses = warehouses.filter((warehouse) => warehouse.active);
  const selectedInvoiceParty = invoiceForm.kind === 'sales' ? customers[0]?.id : vendors[0]?.id;
  const invoicePartyId = invoiceForm.partyId || selectedInvoiceParty || '';
  const invoiceItemId = invoiceForm.itemId || activeItems[0]?.id || '';
  const selectedInvoiceItem = items.find((item) => item.id === invoiceItemId);
  const invoiceWarehouseId = invoiceForm.warehouseId || activeWarehouses[0]?.id || '';
  const invoiceAvailableQty =
    warehouseStock.find((row) => row.itemId === invoiceItemId && row.warehouseId === invoiceWarehouseId)?.quantity ?? 0;
  const invoiceRate =
    invoiceForm.rate ||
    (invoiceForm.kind === 'sales' ? selectedInvoiceItem?.saleRate ?? '' : selectedInvoiceItem?.purchaseRate ?? '');
  const invoiceVatRate = invoiceForm.vatRate || selectedInvoiceItem?.vatRate || '13';
  const receivableAccountId =
    invoiceForm.receivableAccountId || assetAccounts.find((account) => account.name.toLowerCase().includes('receivable'))?.id || '';
  const vatReceivableAccountId =
    invoiceForm.vatReceivableAccountId || assetAccounts.find((account) => account.name.toLowerCase().includes('vat'))?.id || '';
  const payableAccountId =
    invoiceForm.payableAccountId || liabilityAccounts.find((account) => account.name.toLowerCase().includes('payable'))?.id || '';
  const vatPayableAccountId =
    invoiceForm.vatPayableAccountId || liabilityAccounts.find((account) => account.name.toLowerCase().includes('vat'))?.id || '';
  const salesAccountId = invoiceForm.salesAccountId || incomeAccounts[0]?.id || '';
  const purchaseAccountId = invoiceForm.purchaseAccountId || expenseAccounts[0]?.id || '';
  const cashAccountId =
    settlementForm.cashAccountId ||
    assetAccounts.find((account) => account.name.toLowerCase().includes('cash') || account.name.toLowerCase().includes('bank'))?.id ||
    '';
  const settlementReceivableAccountId = settlementForm.receivableAccountId || receivableAccountId;
  const settlementPayableAccountId = settlementForm.payableAccountId || payableAccountId;
  const activeAccounts = accounts.filter((account) => account.active);
  const invoiceNo = invoiceForm.invoiceNo.trim();
  const settlementVoucherNo = settlementForm.voucherNo.trim();
  const journalVoucherNo = journalForm.voucherNo.trim();
  const tenantName = tenantForm.name.trim();
  const tenantLegalName = tenantForm.legalName.trim();
  const tenantPanVatNumber = tenantForm.panVatNumber.trim();
  const tenantAdminEmail = tenantForm.adminEmail.trim();
  const tenantAdminName = tenantForm.adminName.trim();
  const branchCode = branchForm.code.trim();
  const branchName = branchForm.name.trim();
  const branchAddress = branchForm.address.trim();
  const accountCode = accountForm.code.trim();
  const accountName = accountForm.name.trim();
  const partyName = partyForm.name.trim();
  const partyPanVatNo = partyForm.panVatNo.trim();
  const partyAddress = partyForm.address.trim();
  const partyPhone = partyForm.phone.trim();
  const partyEmail = partyForm.email.trim();
  const itemSku = itemForm.sku.trim();
  const itemName = itemForm.name.trim();
  const itemUnit = itemForm.unit.trim();
  const warehouseCode = warehouseForm.code.trim();
  const warehouseName = warehouseForm.name.trim();
  const roleName = roleForm.name.trim();
  const roleDescription = roleForm.description.trim();
  const userEmail = userForm.email.trim();
  const userFullName = userForm.fullName.trim();
  const normalizeKey = (value: string) => value.trim().toLowerCase();
  const branchCodeExists = Boolean(selectedTenant?.branches?.some((branch) => normalizeKey(branch.code) === normalizeKey(branchCode)));
  const accountCodeExists = accounts.some((account) => normalizeKey(account.code) === normalizeKey(accountCode));
  const itemSkuExists = items.some((item) => normalizeKey(item.sku) === normalizeKey(itemSku));
  const warehouseCodeExists = warehouses.some((warehouse) => normalizeKey(warehouse.code) === normalizeKey(warehouseCode));
  const roleNameExists = roles.some((role) => normalizeKey(role.name) === normalizeKey(roleName));
  const userEmailExists = tenantUsers.some((user) => normalizeKey(user.email) === normalizeKey(userEmail));
  const tenantAdminEmailExistsInLoadedTenant = tenantUsers.some((user) => normalizeKey(user.email) === normalizeKey(tenantAdminEmail));
  const journalVoucherExists = (voucherNo: string) => journalRegister.some((entry) => entry.voucherNo === voucherNo);
  const invoiceNumberReason =
    invoiceForm.kind === 'sales'
      ? salesInvoices.some((invoice) => invoice.invoiceNo === invoiceNo)
        ? `Sales invoice ${invoiceNo} already exists`
        : journalVoucherExists(`SI-${invoiceNo}`)
          ? `Journal voucher SI-${invoiceNo} already exists`
          : ''
      : purchaseInvoices.some((invoice) => invoice.invoiceNo === invoiceNo)
        ? `Purchase invoice ${invoiceNo} already exists`
        : journalVoucherExists(`PI-${invoiceNo}`)
          ? `Journal voucher PI-${invoiceNo} already exists`
          : '';
  const settlementNumberReason =
    settlementForm.kind === 'receipt'
      ? receipts.some((voucher) => voucher.voucherNo === settlementVoucherNo)
        ? `Receipt voucher ${settlementVoucherNo} already exists`
        : journalVoucherExists(`RV-${settlementVoucherNo}`)
          ? `Journal voucher RV-${settlementVoucherNo} already exists`
          : ''
      : payments.some((voucher) => voucher.voucherNo === settlementVoucherNo)
        ? `Payment voucher ${settlementVoucherNo} already exists`
        : journalVoucherExists(`PV-${settlementVoucherNo}`)
          ? `Journal voucher PV-${settlementVoucherNo} already exists`
          : '';
  const postingDateReason = (dateAd: string) => {
    if (!defaultFiscalYear || !dateAd) return '';
    const postingDate = new Date(dateAd);
    const startAd = new Date(defaultFiscalYear.startAd);
    const endAd = new Date(defaultFiscalYear.endAd);
    if (Number.isNaN(postingDate.getTime())) return 'Posting date is invalid';
    if (postingDate < startAd || postingDate > endAd) {
      return `Posting date must be within fiscal year ${defaultFiscalYear.label}`;
    }
    return '';
  };
  const branchMissingReason = !selectedTenant
    ? 'Select a company'
    : branchLimitReached
      ? `Branch limit reached. Active ${activeBranchCount} of ${branchLimit}`
      : !branchCode
        ? 'Enter branch code'
        : branchCodeExists
          ? `Branch code ${branchCode} already exists`
        : !branchName
          ? 'Enter branch name'
          : '';
  const userMissingReason = !selectedTenant
    ? 'Select a company'
    : userLimitReached
      ? `User limit reached. Active ${activeUserCount} of ${userLimit}`
      : !userFullName
        ? 'Enter full name'
        : !userEmail
          ? 'Enter email'
          : userEmailExists
            ? `User email ${userEmail} already exists`
            : !userForm.password
              ? 'Enter password'
              : userForm.password.length < 8
                ? 'Password must be at least 8 characters'
                : '';
  const tenantMissingReason = !canManageCompanies
    ? 'Superadmin access is required'
    : !tenantName
      ? 'Enter company name'
      : !tenantAdminEmail
        ? 'Enter admin email'
        : tenantAdminEmailExistsInLoadedTenant
          ? `Admin email ${tenantAdminEmail} already exists`
          : !tenantAdminName
            ? 'Enter admin name'
            : !tenantForm.adminPassword
              ? 'Enter admin password'
              : tenantForm.adminPassword.length < 8
                ? 'Admin password must be at least 8 characters'
                : '';
  const roleMissingReason = !selectedTenant
    ? 'Select a company'
    : !roleName
      ? 'Enter role name'
      : roleNameExists
        ? `Role ${roleName} already exists`
        : !roleForm.permissionKeys.length
          ? 'Select at least one permission'
          : '';
  const accountMissingReason = !selectedTenant
    ? 'Select a company'
    : !accountCode
      ? 'Enter account code'
      : accountCodeExists
        ? `Account code ${accountCode} already exists`
        : !accountName
          ? 'Enter account name'
          : '';
  const partyMissingReason = !selectedTenant ? 'Select a company' : !partyName ? 'Enter party name' : '';
  const itemMissingReason = !selectedTenant
    ? 'Select a company'
    : !itemSku
      ? 'Enter item SKU'
      : itemSkuExists
        ? `Item SKU ${itemSku} already exists`
        : !itemName
          ? 'Enter item name'
          : !itemUnit
            ? 'Enter item unit'
            : Number(itemForm.saleRate) < 0
              ? 'Sale rate cannot be negative'
              : Number(itemForm.purchaseRate) < 0
                ? 'Purchase rate cannot be negative'
                : Number(itemForm.vatRate) < 0
                  ? 'VAT rate cannot be negative'
                  : '';
  const warehouseMissingReason = !selectedTenant
    ? 'Select a company'
    : !warehouseCode
      ? 'Enter warehouse code'
      : warehouseCodeExists
        ? `Warehouse code ${warehouseCode} already exists`
        : !warehouseName
          ? 'Enter warehouse name'
        : '';
  const licenseMissingReason = !selectedTenant
    ? 'Select a company'
    : !licenseForm.planId
      ? 'Select a license plan'
      : selectedLicensePlan && activeUserCount > selectedLicensePlan.userLimit
        ? `Active users ${activeUserCount} exceed selected plan limit ${selectedLicensePlan.userLimit}`
        : selectedLicensePlan && activeBranchCount > selectedLicensePlan.branchLimit
          ? `Active branches ${activeBranchCount} exceed selected plan limit ${selectedLicensePlan.branchLimit}`
          : selectedLicensePlan && activePosTerminalCount > selectedLicensePlan.posTerminalLimit
            ? `Active POS terminals ${activePosTerminalCount} exceed selected plan limit ${selectedLicensePlan.posTerminalLimit}`
      : !licenseForm.startsAt
        ? 'Enter license start date'
        : !licenseForm.expiresAt
          ? 'Enter license expiry date'
          : new Date(licenseForm.startsAt) >= new Date(licenseForm.expiresAt)
            ? 'License expiry date must be after start date'
            : '';
  const invoiceMissingReason = !selectedTenant?.defaultFiscalYearId
    ? 'Default fiscal year missing'
    : defaultFiscalYear?.closed
      ? `Default fiscal year ${defaultFiscalYear.label} is closed`
    : postingDateReason(invoiceForm.dateAd)
      ? postingDateReason(invoiceForm.dateAd)
    : !invoiceNo
      ? 'Enter invoice number'
      : invoiceNumberReason
        ? invoiceNumberReason
      : !invoicePartyId
        ? invoiceForm.kind === 'sales'
          ? 'Create or select a customer'
          : 'Create or select a vendor'
        : !invoiceItemId
          ? 'Create or select an inventory item'
          : !invoiceWarehouseId
            ? 'Create or select a warehouse'
            : invoiceForm.kind === 'sales' && Number(invoiceForm.quantity) > invoiceAvailableQty
              ? `Insufficient stock. Available ${invoiceAvailableQty.toLocaleString('en-NP', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`
              : !invoiceRate
                ? 'Enter invoice rate'
                : invoiceForm.kind === 'sales' && !receivableAccountId
                  ? 'Select receivable account'
                  : invoiceForm.kind === 'sales' && !salesAccountId
                    ? 'Select sales account'
                    : invoiceForm.kind === 'sales' && !vatPayableAccountId
                      ? 'Select VAT payable account'
                      : invoiceForm.kind === 'purchase' && !payableAccountId
                        ? 'Select payable account'
                        : invoiceForm.kind === 'purchase' && !purchaseAccountId
                          ? 'Select purchase account'
                          : invoiceForm.kind === 'purchase' && !vatReceivableAccountId
                            ? 'Select VAT receivable account'
                            : '';
  const settlementMissingReason = !selectedTenant?.defaultFiscalYearId
    ? 'Default fiscal year missing'
    : defaultFiscalYear?.closed
      ? `Default fiscal year ${defaultFiscalYear.label} is closed`
    : postingDateReason(settlementForm.dateAd)
      ? postingDateReason(settlementForm.dateAd)
    : !settlementVoucherNo
      ? 'Enter voucher number'
      : settlementNumberReason
        ? settlementNumberReason
      : !settlementForm.amount
        ? 'Enter amount'
        : !cashAccountId
          ? 'Select cash or bank account'
          : settlementForm.kind === 'receipt' && !settlementReceivableAccountId
            ? 'Select receivable account'
            : settlementForm.kind === 'payment' && !settlementPayableAccountId
              ? 'Select payable account'
              : '';
  const journalMissingReason = !selectedTenant?.defaultFiscalYearId
    ? 'Default fiscal year missing'
    : defaultFiscalYear?.closed
      ? `Default fiscal year ${defaultFiscalYear.label} is closed`
    : postingDateReason(journalForm.dateAd)
      ? postingDateReason(journalForm.dateAd)
    : !journalVoucherNo
      ? 'Enter voucher number'
      : journalVoucherExists(journalVoucherNo)
        ? `Journal voucher ${journalVoucherNo} already exists`
      : !journalForm.debitAccountId
        ? 'Select debit account'
        : !journalForm.creditAccountId
          ? 'Select credit account'
          : journalForm.debitAccountId === journalForm.creditAccountId
            ? 'Debit and credit accounts must be different'
            : !journalForm.amount
              ? 'Enter amount'
              : Number(journalForm.amount) <= 0
                ? 'Amount must be greater than zero'
                : '';
  const stockItemId = stockForm.itemId || activeItems[0]?.id || '';
  const stockWarehouseId = stockForm.warehouseId || activeWarehouses[0]?.id || '';
  const stockAdjustmentAvailableQty =
    warehouseStock.find((row) => row.itemId === stockItemId && row.warehouseId === stockWarehouseId)?.quantity ?? 0;
  const transferItemId = stockTransferForm.itemId || stockItemId;
  const transferFromWarehouseId = stockTransferForm.fromWarehouseId || activeWarehouses[0]?.id || '';
  const transferToWarehouseId =
    stockTransferForm.toWarehouseId || activeWarehouses.find((warehouse) => warehouse.id !== transferFromWarehouseId)?.id || '';
  const transferAvailableQty =
    warehouseStock.find((row) => row.itemId === transferItemId && row.warehouseId === transferFromWarehouseId)?.quantity ?? 0;
  const stockMissingReason = !stockItemId
    ? 'Create or select an inventory item'
    : !stockWarehouseId
      ? 'Create or select a warehouse'
      : !stockForm.quantity
        ? 'Enter adjustment quantity'
        : Number(stockForm.quantity) === 0
          ? 'Adjustment quantity cannot be zero'
          : Number(stockForm.quantity) < 0 && Math.abs(Number(stockForm.quantity)) > stockAdjustmentAvailableQty
            ? `Insufficient stock. Available ${stockAdjustmentAvailableQty.toLocaleString('en-NP', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`
        : '';
  const stockTransferMissingReason = !transferItemId
    ? 'Create or select an inventory item'
    : !transferFromWarehouseId
      ? 'Select source warehouse'
      : !transferToWarehouseId
        ? 'Create or select destination warehouse'
        : transferFromWarehouseId === transferToWarehouseId
          ? 'Transfer warehouses must be different'
          : !stockTransferForm.quantity
            ? 'Enter transfer quantity'
            : Number(stockTransferForm.quantity) <= 0
              ? 'Transfer quantity must be greater than zero'
              : Number(stockTransferForm.quantity) > transferAvailableQty
                ? `Insufficient stock. Available ${transferAvailableQty.toLocaleString('en-NP', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                : '';
  const stockBalances = stockMovements.reduce((next, movement) => {
    next.set(movement.itemId, (next.get(movement.itemId) ?? 0) + Number(movement.quantity));
    return next;
  }, new Map<string, number>());
  const stockValuationTotal = stockValuation.reduce((sum, row) => sum + row.value, 0);
  const salesVatTotals = salesVatBook.reduce(
    (total, row) => ({
      taxableAmount: total.taxableAmount + row.taxableAmount,
      vatAmount: total.vatAmount + row.vatAmount,
      total: total.total + row.total,
    }),
    { taxableAmount: 0, vatAmount: 0, total: 0 },
  );
  const purchaseVatTotals = purchaseVatBook.reduce(
    (total, row) => ({
      taxableAmount: total.taxableAmount + row.taxableAmount,
      vatAmount: total.vatAmount + row.vatAmount,
      total: total.total + row.total,
    }),
    { taxableAmount: 0, vatAmount: 0, total: 0 },
  );
  const trialDebitTotal = trialBalance.reduce((sum, row) => sum + row.debit, 0);
  const trialCreditTotal = trialBalance.reduce((sum, row) => sum + row.credit, 0);
  const ledgerDebitTotal = generalLedger.reduce((sum, line) => sum + line.debit, 0);
  const ledgerCreditTotal = generalLedger.reduce((sum, line) => sum + line.credit, 0);
  const cashBookReceiptTotal = cashBook.reduce((sum, line) => sum + line.receipt, 0);
  const cashBookPaymentTotal = cashBook.reduce((sum, line) => sum + line.payment, 0);
  const statementTotals = financialStatements ?? {
    profitAndLoss: { rows: [], totals: { income: 0, expense: 0, netProfit: 0 } },
    balanceSheet: {
      rows: [],
      totals: { assets: 0, liabilities: 0, equity: 0, retainedEarnings: 0, liabilitiesAndEquity: 0 },
    },
  };
  const formatAmount = (value: string | number) =>
    Number(value).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const moduleDisableReason = (moduleKey: string) => {
    if (moduleKey === 'accounting') {
      const hasAccountingActivity =
        journalRegister.length + salesInvoices.length + purchaseInvoices.length + receipts.length + payments.length > 0;
      return hasAccountingActivity ? 'Cannot disable accounting while accounting transactions exist' : '';
    }
    if (moduleKey === 'inventory') {
      return stockMovements.length > 0 ? 'Cannot disable inventory while stock movements exist' : '';
    }
    if (moduleKey === 'pos') {
      return activePosTerminalCount > 0 ? 'Cannot disable POS while active terminals exist' : '';
    }
    return '';
  };

  const moduleCards = useMemo(() => {
    if (!selectedTenant) {
      return data.modules.slice(0, 9).map((module) => ({
        key: module.key,
        name: module.name,
        enabled: module.defaultEnabled,
        label: module.defaultEnabled ? 'Default enabled' : 'Available add-on',
      }));
    }

    const enabledByKey = new Map(selectedTenant.tenantModules.map((module) => [module.module.key, module.enabled]));
    return data.modules.slice(0, 12).map((module) => {
      const enabled = enabledByKey.get(module.key) ?? false;
      return {
        key: module.key,
        name: module.name,
        enabled,
        label: enabled ? 'Enabled' : module.category === 'INDUSTRY' ? 'Available add-on' : 'Disabled',
      };
    });
  }, [data.modules, selectedTenant]);

  const loadDashboard = useCallback(async (token: string) => {
    setLoading(true);
    setError('');
    try {
      const [tenants, modules, plans] = await Promise.all([
        apiRequest<Tenant[]>('/api/tenants', token),
        apiRequest<ModuleCatalogItem[]>('/api/developer/modules', token),
        apiRequest<LicensePlan[]>('/api/developer/licensing/plans', token),
      ]);
      setData({ tenants, modules, plans });
      setSelectedTenantId((current) => current || tenants[0]?.id || '');
      setLicenseForm((current) => ({ ...current, planId: current.planId || plans[0]?.id || '' }));
    } catch (err) {
      if (err instanceof Error && err.message === 'Unauthorized') {
        window.localStorage.removeItem(sessionKey);
        setSession(null);
        setData({ tenants: [], modules: [], plans: [] });
        setAccounts([]);
        setSalesInvoices([]);
        setPurchaseInvoices([]);
        setReceipts([]);
        setPayments([]);
        setSalesVatBook([]);
        setPurchaseVatBook([]);
        setAuditLogs([]);
        setTrialBalance([]);
        setFinancialStatements(null);
        setGeneralLedger([]);
        setJournalRegister([]);
        setCashBook([]);
        setLedgerAccountId('');
        setStockMovements([]);
        setStockValuation([]);
        setWarehouseStock([]);
        setPosTerminals([]);
        setStockLedgerFilter({ itemId: '', warehouseId: '' });
        setTenantUsers([]);
        setRoles([]);
        setPermissions([]);
        setFiscalYears([]);
        setSelectedTenantId('');
        setError('Session expired. Please sign in again.');
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) void loadDashboard(session.token);
  }, [loadDashboard, session]);

  const loadAccounts = useCallback(async (token: string, tenantId: string) => {
    if (!tenantId) {
      setAccounts([]);
      setLedgerAccountId('');
      return;
    }
    try {
      const nextAccounts = await apiRequest<ChartAccount[]>(
        `/api/accounting/chart-of-accounts?tenantId=${encodeURIComponent(tenantId)}`,
        token,
      );
      setAccounts(nextAccounts);
      setLedgerAccountId((current) =>
        nextAccounts.some((account) => account.id === current) ? current : nextAccounts[0]?.id || '',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load chart of accounts');
    }
  }, []);

  const loadInventory = useCallback(async (token: string, tenantId: string, itemId = '', warehouseId = '') => {
    if (!tenantId) {
      setItems([]);
      setWarehouses([]);
      setStockMovements([]);
      setStockValuation([]);
      setWarehouseStock([]);
      setStockLedgerFilter({ itemId: '', warehouseId: '' });
      return;
    }
    try {
      const stockLedgerQuery = new URLSearchParams({ tenantId });
      if (itemId) stockLedgerQuery.set('itemId', itemId);
      if (warehouseId) stockLedgerQuery.set('warehouseId', warehouseId);
      const [nextItems, nextWarehouses, nextStockMovements, nextStockValuation, nextWarehouseStock] = await Promise.all([
        apiRequest<InventoryItem[]>(`/api/inventory/items?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<Warehouse[]>(`/api/inventory/warehouses?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<StockMovement[]>(`/api/inventory/stock-ledger?${stockLedgerQuery.toString()}`, token),
        apiRequest<StockValuationRow[]>(`/api/inventory/stock-valuation?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<WarehouseStockRow[]>(`/api/inventory/warehouse-stock?tenantId=${encodeURIComponent(tenantId)}`, token),
      ]);
      setItems(nextItems);
      setWarehouses(nextWarehouses);
      setStockMovements(nextStockMovements);
      setStockValuation(nextStockValuation);
      setWarehouseStock(nextWarehouseStock);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inventory setup');
    }
  }, []);

  const loadParties = useCallback(async (token: string, tenantId: string) => {
    if (!tenantId) {
      setCustomers([]);
      setVendors([]);
      return;
    }
    try {
      const [nextCustomers, nextVendors] = await Promise.all([
        apiRequest<Party[]>(`/api/accounting/customers?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<Party[]>(`/api/accounting/vendors?tenantId=${encodeURIComponent(tenantId)}`, token),
      ]);
      setCustomers(nextCustomers);
      setVendors(nextVendors);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load parties');
    }
  }, []);

  const loadAccessControl = useCallback(async (token: string, tenantId: string) => {
    if (!tenantId) {
      setTenantUsers([]);
      setRoles([]);
      setPermissions([]);
      return;
    }
    try {
      const [nextUsers, nextRoles, nextPermissions] = await Promise.all([
        apiRequest<TenantUser[]>(`/api/users?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<Role[]>(`/api/roles?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<Permission[]>('/api/roles/permissions', token),
      ]);
      setTenantUsers(nextUsers);
      setRoles(nextRoles);
      setPermissions(nextPermissions);
      setUserForm((current) => ({ ...current, roleId: current.roleId || nextRoles[0]?.id || '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users and roles');
    }
  }, []);

  const loadFiscalYears = useCallback(async (token: string, tenantId: string) => {
    if (!tenantId) {
      setFiscalYears([]);
      return;
    }
    try {
      const nextFiscalYears = await apiRequest<FiscalYear[]>(`/api/tenants/${tenantId}/fiscal-years`, token);
      setFiscalYears(nextFiscalYears);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load fiscal years');
    }
  }, []);

  const loadPosTerminals = useCallback(async (token: string, tenantId: string) => {
    if (!tenantId) {
      setPosTerminals([]);
      return;
    }
    try {
      const terminals = await apiRequest<PosTerminal[]>(`/api/pos/terminals?tenantId=${encodeURIComponent(tenantId)}`, token);
      setPosTerminals(terminals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load POS terminals');
    }
  }, []);

  const loadReports = useCallback(async (token: string, tenantId: string, fiscalYearId?: string | null) => {
    if (!tenantId) {
      setSalesInvoices([]);
      setPurchaseInvoices([]);
      setReceipts([]);
      setPayments([]);
      setSalesVatBook([]);
      setPurchaseVatBook([]);
      setAuditLogs([]);
      setTrialBalance([]);
      setFinancialStatements(null);
      setGeneralLedger([]);
      setJournalRegister([]);
      setCashBook([]);
      return;
    }
    try {
      const [
        nextSalesInvoices,
        nextPurchaseInvoices,
        nextTrialBalance,
        nextFinancialStatements,
        nextJournalRegister,
        nextCashBook,
        nextSalesVatBook,
        nextPurchaseVatBook,
        nextAuditLogs,
      ] = await Promise.all([
        apiRequest<SalesInvoice[]>(`/api/accounting/sales-invoices?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<PurchaseInvoice[]>(`/api/accounting/purchase-invoices?tenantId=${encodeURIComponent(tenantId)}`, token),
        fiscalYearId
          ? apiRequest<TrialBalanceRow[]>(
              `/api/accounting/trial-balance?tenantId=${encodeURIComponent(tenantId)}&fiscalYearId=${encodeURIComponent(
                fiscalYearId,
              )}`,
              token,
            )
          : Promise.resolve([]),
        fiscalYearId
          ? apiRequest<FinancialStatements>(
              `/api/accounting/financial-statements?tenantId=${encodeURIComponent(
                tenantId,
              )}&fiscalYearId=${encodeURIComponent(fiscalYearId)}`,
              token,
            )
          : Promise.resolve(null),
        fiscalYearId
          ? apiRequest<JournalRegisterEntry[]>(
              `/api/accounting/journals?tenantId=${encodeURIComponent(tenantId)}&fiscalYearId=${encodeURIComponent(
                fiscalYearId,
              )}`,
              token,
            )
          : Promise.resolve([]),
        fiscalYearId
          ? apiRequest<CashBookLine[]>(
              `/api/accounting/cash-book?tenantId=${encodeURIComponent(tenantId)}&fiscalYearId=${encodeURIComponent(
                fiscalYearId,
              )}`,
              token,
            )
          : Promise.resolve([]),
        apiRequest<VatBookRow[]>(`/api/accounting/vat-book/sales?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<VatBookRow[]>(`/api/accounting/vat-book/purchases?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<AuditLogEntry[]>(`/api/audit/logs?tenantId=${encodeURIComponent(tenantId)}`, token),
      ]);
      const [nextReceipts, nextPayments] = await Promise.all([
        apiRequest<SettlementVoucher[]>(`/api/accounting/receipts?tenantId=${encodeURIComponent(tenantId)}`, token),
        apiRequest<SettlementVoucher[]>(`/api/accounting/payments?tenantId=${encodeURIComponent(tenantId)}`, token),
      ]);
      setSalesInvoices(nextSalesInvoices);
      setPurchaseInvoices(nextPurchaseInvoices);
      setReceipts(nextReceipts);
      setPayments(nextPayments);
      setSalesVatBook(nextSalesVatBook);
      setPurchaseVatBook(nextPurchaseVatBook);
      setAuditLogs(nextAuditLogs);
      setTrialBalance(nextTrialBalance);
      setFinancialStatements(nextFinancialStatements);
      setJournalRegister(nextJournalRegister);
      setCashBook(nextCashBook);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports');
    }
  }, []);

  const loadGeneralLedger = useCallback(
    async (token: string, tenantId: string, fiscalYearId?: string | null, accountId?: string) => {
      if (!tenantId || !fiscalYearId || !accountId) {
        setGeneralLedger([]);
        return;
      }
      try {
        const lines = await apiRequest<GeneralLedgerLine[]>(
          `/api/accounting/general-ledger?tenantId=${encodeURIComponent(tenantId)}&fiscalYearId=${encodeURIComponent(
            fiscalYearId,
          )}&accountId=${encodeURIComponent(accountId)}`,
          token,
        );
        setGeneralLedger(lines);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load general ledger');
      }
    },
    [],
  );

  useEffect(() => {
    if (session && selectedTenant?.id) void loadAccounts(session.token, selectedTenant.id);
  }, [loadAccounts, selectedTenant?.id, session]);

  useEffect(() => {
    if (session && selectedTenant?.id) void loadParties(session.token, selectedTenant.id);
  }, [loadParties, selectedTenant?.id, session]);

  useEffect(() => {
    if (session && selectedTenant?.id) void loadAccessControl(session.token, selectedTenant.id);
  }, [loadAccessControl, selectedTenant?.id, session]);

  useEffect(() => {
    if (session && selectedTenant?.id) void loadFiscalYears(session.token, selectedTenant.id);
  }, [loadFiscalYears, selectedTenant?.id, session]);

  useEffect(() => {
    if (session && selectedTenant?.id) void loadPosTerminals(session.token, selectedTenant.id);
  }, [loadPosTerminals, selectedTenant?.id, session]);

  useEffect(() => {
    if (session && selectedTenant?.id) {
      void loadInventory(session.token, selectedTenant.id, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId);
    }
  }, [loadInventory, selectedTenant?.id, session, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId]);

  useEffect(() => {
    if (session && selectedTenant?.id) {
      void loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
    }
  }, [loadReports, selectedTenant?.defaultFiscalYearId, selectedTenant?.id, session]);

  useEffect(() => {
    if (session && selectedTenant?.id && selectedTenant.defaultFiscalYearId && ledgerAccountId) {
      void loadGeneralLedger(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId, ledgerAccountId);
    } else {
      setGeneralLedger([]);
    }
  }, [ledgerAccountId, loadGeneralLedger, selectedTenant?.defaultFiscalYearId, selectedTenant?.id, session]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await apiRequest<LoginResponse>('/api/auth/login', undefined, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      const nextSession = {
        token: response.accessToken,
        email: response.user.email,
        isSuperadmin: response.user.isSuperadmin,
      };
      window.localStorage.setItem(sessionKey, JSON.stringify(nextSession));
      setSession(nextSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    window.localStorage.removeItem(sessionKey);
    setSession(null);
    setData({ tenants: [], modules: [], plans: [] });
    setAccounts([]);
    setCustomers([]);
    setVendors([]);
    setSalesInvoices([]);
    setPurchaseInvoices([]);
    setReceipts([]);
    setPayments([]);
    setSalesVatBook([]);
    setPurchaseVatBook([]);
    setAuditLogs([]);
    setTrialBalance([]);
    setFinancialStatements(null);
    setGeneralLedger([]);
    setJournalRegister([]);
    setCashBook([]);
    setLedgerAccountId('');
    setItems([]);
    setWarehouses([]);
    setStockMovements([]);
    setStockValuation([]);
    setWarehouseStock([]);
    setPosTerminals([]);
    setStockLedgerFilter({ itemId: '', warehouseId: '' });
    setTenantUsers([]);
    setRoles([]);
    setPermissions([]);
    setFiscalYears([]);
    setSelectedTenantId('');
  }

  async function changeTenantStatus(tenantId: string, active: boolean) {
    if (!session) return;
    if (!canManageCompanies) {
      setError('Superadmin access is required');
      return;
    }
    setActionBusy(`tenant-${tenantId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/tenants/${tenantId}/${active ? 'activate' : 'deactivate'}`, session.token, {
        method: 'PATCH',
      });
      await loadDashboard(session.token);
      setNotice(active ? 'Company activated' : 'Company deactivated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update company');
    } finally {
      setActionBusy('');
    }
  }

  async function toggleTenantModule(moduleKey: string, enabled: boolean) {
    if (!session || !selectedTenant) return;
    setActionBusy(`module-${moduleKey}`);
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/developer/modules/tenant', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          moduleKey,
          enabled,
        }),
      });
      await loadDashboard(session.token);
      setNotice(enabled ? 'Module enabled' : 'Module disabled');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update module');
    } finally {
      setActionBusy('');
    }
  }

  async function createTenant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    if (!canManageCompanies) {
      setError('Superadmin access is required');
      return;
    }
    if (tenantMissingReason) {
      setError(tenantMissingReason);
      return;
    }

    setActionBusy('tenant-create');
    setError('');
    setNotice('');
    try {
      const created = await apiRequest<Tenant>('/api/tenants', session.token, {
        method: 'POST',
        body: JSON.stringify({
          name: tenantName,
          legalName: tenantLegalName || undefined,
          panVatNumber: tenantPanVatNumber || undefined,
          defaultCalendar: tenantForm.defaultCalendar,
          adminEmail: tenantAdminEmail,
          adminName: tenantAdminName,
          adminPassword: tenantForm.adminPassword,
        }),
      });
      setTenantForm({
        name: '',
        legalName: '',
        panVatNumber: '',
        defaultCalendar: 'BOTH',
        adminEmail: '',
        adminName: '',
        adminPassword: '',
      });
      await loadDashboard(session.token);
      setSelectedTenantId(created.id);
      setNotice('Company created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create company');
    } finally {
      setActionBusy('');
    }
  }

  async function createBranch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (branchMissingReason) {
      setError(branchMissingReason);
      return;
    }

    setActionBusy('branch-create');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/tenants/branches', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          name: branchName,
          code: branchCode,
          address: branchAddress || undefined,
        }),
      });
      setBranchForm({ name: '', code: '', address: '' });
      await loadDashboard(session.token);
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice('Branch created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create branch');
    } finally {
      setActionBusy('');
    }
  }

  async function changeBranchStatus(branchId: string, active: boolean) {
    if (!session || !selectedTenant) return;
    setActionBusy(`branch-status-${branchId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/tenants/branches/${branchId}/${active ? 'activate' : 'deactivate'}`, session.token, {
        method: 'PATCH',
      });
      await loadDashboard(session.token);
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice(active ? 'Branch activated' : 'Branch deactivated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update branch');
    } finally {
      setActionBusy('');
    }
  }

  async function createFiscalYear(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;

    setActionBusy('fiscal-year-create');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/tenants/fiscal-years', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          label: fiscalYearForm.label,
          startAd: fiscalYearForm.startAd,
          endAd: fiscalYearForm.endAd,
          startBs: fiscalYearForm.startBs,
          endBs: fiscalYearForm.endBs,
        }),
      });
      await loadFiscalYears(session.token, selectedTenant.id);
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice('Fiscal year created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create fiscal year');
    } finally {
      setActionBusy('');
    }
  }

  async function setDefaultFiscalYear(fiscalYearId: string) {
    if (!session || !selectedTenant) return;
    setActionBusy(`fiscal-year-${fiscalYearId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/tenants/${selectedTenant.id}/fiscal-years/${fiscalYearId}/default`, session.token, {
        method: 'PATCH',
      });
      await loadDashboard(session.token);
      await loadFiscalYears(session.token, selectedTenant.id);
      await loadReports(session.token, selectedTenant.id, fiscalYearId);
      setNotice('Default fiscal year updated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to set fiscal year');
    } finally {
      setActionBusy('');
    }
  }

  async function changeFiscalYearClosed(fiscalYearId: string, closed: boolean) {
    if (!session || !selectedTenant) return;
    const fiscalYear = fiscalYears.find((year) => year.id === fiscalYearId);
    if (closed && !window.confirm(`Close fiscal year ${fiscalYear?.label ?? ''}? New postings will be blocked.`)) return;

    setActionBusy(`fiscal-year-close-${fiscalYearId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(
        `/api/tenants/${selectedTenant.id}/fiscal-years/${fiscalYearId}/${closed ? 'close' : 'reopen'}`,
        session.token,
        {
          method: 'PATCH',
        },
      );
      await loadDashboard(session.token);
      await loadFiscalYears(session.token, selectedTenant.id);
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice(closed ? 'Fiscal year closed' : 'Fiscal year reopened');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update fiscal year');
    } finally {
      setActionBusy('');
    }
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (userMissingReason) {
      setError(userMissingReason);
      return;
    }

    setActionBusy('user-create');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/users', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          email: userEmail,
          fullName: userFullName,
          password: userForm.password,
          roleId: userForm.roleId || undefined,
        }),
      });
      setUserForm((current) => ({ ...current, email: '', fullName: '', password: '' }));
      await loadAccessControl(session.token, selectedTenant.id);
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice('User created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create user');
    } finally {
      setActionBusy('');
    }
  }

  async function changeUserStatus(userId: string, active: boolean) {
    if (!session || !selectedTenant) return;
    setActionBusy(`user-status-${userId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/users/${userId}/${active ? 'activate' : 'deactivate'}`, session.token, {
        method: 'PATCH',
      });
      await loadAccessControl(session.token, selectedTenant.id);
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice(active ? 'User activated' : 'User deactivated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user');
    } finally {
      setActionBusy('');
    }
  }

  async function resetUserPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant || !userPasswordForm.userId) return;
    setActionBusy('user-password');
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/users/${userPasswordForm.userId}/password`, session.token, {
        method: 'PATCH',
        body: JSON.stringify({ password: userPasswordForm.password }),
      });
      setUserPasswordForm({ userId: '', password: '' });
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice('Password reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setActionBusy('');
    }
  }

  function toggleRolePermission(key: string) {
    setRoleForm((current) => ({
      ...current,
      permissionKeys: current.permissionKeys.includes(key)
        ? current.permissionKeys.filter((entry) => entry !== key)
        : [...current.permissionKeys, key],
    }));
  }

  async function createRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (roleMissingReason) {
      setError(roleMissingReason);
      return;
    }

    setActionBusy('role-create');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/roles', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          name: roleName,
          description: roleDescription || undefined,
          permissionKeys: roleForm.permissionKeys,
        }),
      });
      setRoleForm({ name: '', description: '', permissionKeys: ['accounting.reports.read'] });
      await loadAccessControl(session.token, selectedTenant.id);
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice('Role created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create role');
    } finally {
      setActionBusy('');
    }
  }

  async function assignLicense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (licenseMissingReason) {
      setError(licenseMissingReason);
      return;
    }

    setActionBusy('license-assign');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/developer/licensing/assign', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          planId: licenseForm.planId,
          startsAt: licenseForm.startsAt,
          expiresAt: licenseForm.expiresAt,
        }),
      });
      await loadDashboard(session.token);
      setNotice('License assigned');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign license');
    } finally {
      setActionBusy('');
    }
  }

  async function changePosTerminalStatus(terminalId: string, active: boolean) {
    if (!session || !selectedTenant) return;
    setActionBusy(`pos-terminal-${terminalId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/pos/terminals/${terminalId}/${active ? 'activate' : 'deactivate'}`, session.token, {
        method: 'PATCH',
      });
      await loadPosTerminals(session.token, selectedTenant.id);
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice(active ? 'POS terminal activated' : 'POS terminal deactivated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update POS terminal');
    } finally {
      setActionBusy('');
    }
  }

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (accountMissingReason) {
      setError(accountMissingReason);
      return;
    }

    setActionBusy('account-create');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/accounting/chart-of-accounts', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          code: accountCode,
          name: accountName,
          type: accountForm.type,
        }),
      });
      setAccountForm({ code: '', name: '', type: 'ASSET' });
      await loadAccounts(session.token, selectedTenant.id);
      setNotice('Account created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      setActionBusy('');
    }
  }

  async function changeAccountStatus(accountId: string, active: boolean) {
    if (!session || !selectedTenant) return;
    setActionBusy(`account-status-${accountId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/accounting/chart-of-accounts/${accountId}/${active ? 'activate' : 'deactivate'}`, session.token, {
        method: 'PATCH',
      });
      await loadAccounts(session.token, selectedTenant.id);
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice(active ? 'Account activated' : 'Account deactivated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update account');
    } finally {
      setActionBusy('');
    }
  }

  async function createParty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (partyMissingReason) {
      setError(partyMissingReason);
      return;
    }

    setActionBusy('party-create');
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/accounting/${partyForm.kind === 'customer' ? 'customers' : 'vendors'}`, session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          name: partyName,
          panVatNo: partyPanVatNo || undefined,
          address: partyAddress || undefined,
          phone: partyPhone || undefined,
          email: partyEmail || undefined,
        }),
      });
      setPartyForm({ kind: partyForm.kind, name: '', panVatNo: '', address: '', phone: '', email: '' });
      await loadParties(session.token, selectedTenant.id);
      setNotice(partyForm.kind === 'customer' ? 'Customer created' : 'Vendor created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create party');
    } finally {
      setActionBusy('');
    }
  }

  async function createItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (itemMissingReason) {
      setError(itemMissingReason);
      return;
    }

    setActionBusy('item-create');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/inventory/items', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          sku: itemSku,
          name: itemName,
          unit: itemUnit,
          saleRate: Number(itemForm.saleRate),
          purchaseRate: Number(itemForm.purchaseRate),
          vatRate: Number(itemForm.vatRate),
        }),
      });
      setItemForm({ sku: '', name: '', unit: 'pcs', saleRate: '0', purchaseRate: '0', vatRate: '13' });
      await loadInventory(session.token, selectedTenant.id, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId);
      setNotice('Item created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create item');
    } finally {
      setActionBusy('');
    }
  }

  async function createWarehouse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (warehouseMissingReason) {
      setError(warehouseMissingReason);
      return;
    }

    setActionBusy('warehouse-create');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/inventory/warehouses', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          code: warehouseCode,
          name: warehouseName,
        }),
      });
      setWarehouseForm({ code: '', name: '' });
      await loadInventory(session.token, selectedTenant.id, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId);
      setNotice('Warehouse created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create warehouse');
    } finally {
      setActionBusy('');
    }
  }

  async function changeItemStatus(itemId: string, active: boolean) {
    if (!session || !selectedTenant) return;
    setActionBusy(`item-status-${itemId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/inventory/items/${itemId}/${active ? 'activate' : 'deactivate'}`, session.token, {
        method: 'PATCH',
      });
      await loadInventory(session.token, selectedTenant.id, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId);
      setNotice(active ? 'Item activated' : 'Item deactivated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update item');
    } finally {
      setActionBusy('');
    }
  }

  async function changeWarehouseStatus(warehouseId: string, active: boolean) {
    if (!session || !selectedTenant) return;
    setActionBusy(`warehouse-status-${warehouseId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/inventory/warehouses/${warehouseId}/${active ? 'activate' : 'deactivate'}`, session.token, {
        method: 'PATCH',
      });
      await loadInventory(session.token, selectedTenant.id, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId);
      setNotice(active ? 'Warehouse activated' : 'Warehouse deactivated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update warehouse');
    } finally {
      setActionBusy('');
    }
  }

  async function createStockAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (stockMissingReason) {
      setError(stockMissingReason);
      return;
    }

    setActionBusy('stock-adjust');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/inventory/stock-adjustments', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          itemId: stockItemId,
          warehouseId: stockWarehouseId,
          quantity: Number(stockForm.quantity),
          dateAd: stockForm.dateAd,
          dateBs: stockForm.dateBs || undefined,
          reference: stockForm.reference || undefined,
        }),
      });
      setStockForm((current) => ({ ...current, quantity: '', reference: '' }));
      await loadInventory(session.token, selectedTenant.id, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId);
      setNotice('Stock adjustment posted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post stock adjustment');
    } finally {
      setActionBusy('');
    }
  }

  async function createStockTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (stockTransferMissingReason) {
      setError(stockTransferMissingReason);
      return;
    }

    setActionBusy('stock-transfer');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/inventory/stock-transfers', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          itemId: transferItemId,
          fromWarehouseId: transferFromWarehouseId,
          toWarehouseId: transferToWarehouseId,
          quantity: Number(stockTransferForm.quantity),
          dateAd: stockTransferForm.dateAd,
          dateBs: stockTransferForm.dateBs || undefined,
          reference: stockTransferForm.reference || undefined,
        }),
      });
      setStockTransferForm((current) => ({ ...current, quantity: '', reference: '' }));
      await loadInventory(session.token, selectedTenant.id, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId);
      setNotice('Stock transfer posted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post stock transfer');
    } finally {
      setActionBusy('');
    }
  }

  async function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (invoiceMissingReason) {
      setError(invoiceMissingReason);
      return;
    }

    setActionBusy('invoice-create');
    setError('');
    setNotice('');
    try {
      const endpoint = invoiceForm.kind === 'sales' ? '/api/accounting/sales-invoices' : '/api/accounting/purchase-invoices';
      const shared = {
        tenantId: selectedTenant.id,
        fiscalYearId: selectedTenant.defaultFiscalYearId,
        invoiceNo,
        dateAd: invoiceForm.dateAd,
        dateBs: invoiceForm.dateBs || undefined,
        warehouseId: invoiceWarehouseId,
        items: [
          {
            itemId: invoiceItemId,
            quantity: Number(invoiceForm.quantity),
            rate: Number(invoiceRate),
            vatRate: Number(invoiceVatRate),
          },
        ],
      };

      await apiRequest(endpoint, session.token, {
        method: 'POST',
        body: JSON.stringify(
          invoiceForm.kind === 'sales'
            ? {
                ...shared,
                customerId: invoicePartyId,
                receivableAccountId,
                salesAccountId,
                vatPayableAccountId,
              }
            : {
                ...shared,
                vendorId: invoicePartyId,
                payableAccountId,
                purchaseAccountId,
                vatReceivableAccountId,
              },
        ),
      });

      setInvoiceForm((current) => ({ ...current, invoiceNo: '', quantity: '1' }));
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      await loadInventory(session.token, selectedTenant.id, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId);
      setNotice(invoiceForm.kind === 'sales' ? 'Sales invoice posted' : 'Purchase invoice posted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post invoice');
    } finally {
      setActionBusy('');
    }
  }

  async function cancelInvoice(kind: 'sales' | 'purchase', invoiceId: string) {
    if (!session || !selectedTenant) return;
    const invoice =
      kind === 'sales'
        ? salesInvoices.find((entry) => entry.id === invoiceId)
        : purchaseInvoices.find((entry) => entry.id === invoiceId);
    const invoiceLabel = invoice?.invoiceNo ? `${kind} invoice ${invoice.invoiceNo}` : `${kind} invoice`;
    if (!window.confirm(`Cancel ${invoiceLabel}? This will post reversal accounting and stock entries.`)) return;

    setActionBusy(`invoice-cancel-${invoiceId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/accounting/${kind === 'sales' ? 'sales-invoices' : 'purchase-invoices'}/${invoiceId}/cancel`, session.token, {
        method: 'PATCH',
      });
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      await loadInventory(session.token, selectedTenant.id, stockLedgerFilter.itemId, stockLedgerFilter.warehouseId);
      setNotice(kind === 'sales' ? 'Sales invoice cancelled' : 'Purchase invoice cancelled');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel invoice');
    } finally {
      setActionBusy('');
    }
  }

  async function createSettlement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (settlementMissingReason) {
      setError(settlementMissingReason);
      return;
    }

    setActionBusy('settlement-create');
    setError('');
    setNotice('');
    try {
      const endpoint = settlementForm.kind === 'receipt' ? '/api/accounting/receipts' : '/api/accounting/payments';
      await apiRequest(endpoint, session.token, {
        method: 'POST',
        body: JSON.stringify(
          settlementForm.kind === 'receipt'
            ? {
                tenantId: selectedTenant.id,
                fiscalYearId: selectedTenant.defaultFiscalYearId,
                voucherNo: settlementVoucherNo,
                dateAd: settlementForm.dateAd,
                dateBs: settlementForm.dateBs || undefined,
                amount: Number(settlementForm.amount),
                cashAccountId,
                receivableAccountId: settlementReceivableAccountId,
                narration: settlementForm.narration || undefined,
              }
            : {
                tenantId: selectedTenant.id,
                fiscalYearId: selectedTenant.defaultFiscalYearId,
                voucherNo: settlementVoucherNo,
                dateAd: settlementForm.dateAd,
                dateBs: settlementForm.dateBs || undefined,
                amount: Number(settlementForm.amount),
                cashAccountId,
                payableAccountId: settlementPayableAccountId,
                narration: settlementForm.narration || undefined,
              },
        ),
      });

      setSettlementForm((current) => ({ ...current, voucherNo: '', amount: '', narration: '' }));
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      setNotice(settlementForm.kind === 'receipt' ? 'Receipt posted' : 'Payment posted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post settlement');
    } finally {
      setActionBusy('');
    }
  }

  async function createJournal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedTenant) return;
    if (journalMissingReason) {
      setError(journalMissingReason);
      return;
    }

    setActionBusy('journal-create');
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/accounting/journals', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          fiscalYearId: selectedTenant.defaultFiscalYearId,
          voucherNo: journalVoucherNo,
          dateAd: journalForm.dateAd,
          dateBs: journalForm.dateBs || undefined,
          narration: journalForm.narration || undefined,
          lines: [
            {
              debitAccountId: journalForm.debitAccountId,
              debit: Number(journalForm.amount),
              credit: 0,
              memo: journalForm.memo || undefined,
            },
            {
              creditAccountId: journalForm.creditAccountId,
              debit: 0,
              credit: Number(journalForm.amount),
              memo: journalForm.memo || undefined,
            },
          ],
        }),
      });

      setJournalForm((current) => ({ ...current, voucherNo: '', amount: '', narration: '', memo: '' }));
      await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
      await loadGeneralLedger(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId, ledgerAccountId);
      setNotice('Journal voucher posted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post journal voucher');
    } finally {
      setActionBusy('');
    }
  }

  if (!mounted) {
    return (
      <main className="login-shell">
        <section className="login-panel">
          <div>
            <h1>Nepal ERP</h1>
            <p className="muted">Loading admin console</p>
          </div>
        </section>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="login-shell">
        <form className="login-panel" onSubmit={login}>
          <div>
            <h1>Nepal ERP</h1>
            <p className="muted">Developer and superadmin access</p>
          </div>

          <label>
            Email
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" />
          </label>

          <label>
            Password
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete="current-password"
            />
          </label>

          {error ? <p className="error-text">{error}</p> : null}

          <button className="primary-button" disabled={loading} type="submit">
            {loading ? 'Signing in...' : 'Sign in'}
          </button>

          <p className="muted">API: {apiBaseUrl()}</p>
        </form>
      </main>
    );
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">Nepal ERP</div>
        <nav className="nav" aria-label="Main">
          <button>Developer Panel</button>
          <button>Tenants</button>
          <button>Accounting</button>
          <button>Inventory</button>
          <button>POS</button>
          <button>Reports</button>
        </nav>
      </aside>

      <section className="main">
        <div className="topbar">
          <div>
            <h1>Developer Panel</h1>
            <p className="muted">
              {displayDate} - {selectedTenant?.name ?? 'No tenant selected'}
            </p>
          </div>
          <div className="toolbar">
            <span className="muted">{session.email}</span>
            <button className="icon-button" title="Refresh" onClick={() => loadDashboard(session.token)}>
              <RefreshCw size={18} />
            </button>
            <button className="icon-button" title="Sign out" onClick={logout}>
              <LogOut size={18} />
            </button>
          </div>
        </div>

        {error ? <p className="error-text">{error}</p> : null}
        {notice ? <p className="success-text">{notice}</p> : null}

        <section className="grid">
          <article className="card">
            <h2>Tenants</h2>
            <div className="metric">{data.tenants.filter((tenant) => tenant.status === 'ACTIVE').length}</div>
            <p className="muted">Active companies</p>
          </article>
          <article className="card">
            <h2>License</h2>
            <div className="metric">{activeLicense?.status ?? 'None'}</div>
            <p className="muted">Plan: {activeLicense?.plan?.name ?? 'Not assigned'}</p>
          </article>
          <article className="card">
            <h2>Shortcut</h2>
            <div className="metric">{lastAction}</div>
            <p className="muted">Alt+S, Alt+P, F5, F6, Ctrl+Enter</p>
          </article>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Company Control</h2>
              <p className="muted">Switch tenant context, activate companies, and review plan limits.</p>
            </div>
            <select
              className="select-control"
              value={selectedTenant?.id ?? ''}
              onChange={(event) => setSelectedTenantId(event.target.value)}
            >
              {data.tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </option>
              ))}
            </select>
          </div>

          <table className="table">
            <thead>
              <tr>
                <th>Company</th>
                <th>PAN/VAT</th>
                <th>Status</th>
                <th>License</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.tenants.map((tenant) => (
                <tr key={tenant.id}>
                  <td>{tenant.name}</td>
                  <td>{tenant.panVatNumber ?? '-'}</td>
                  <td>
                    <span className={tenant.status === 'ACTIVE' ? 'badge badge-ok' : 'badge'}>{tenant.status}</span>
                  </td>
                  <td>{tenant.licenses[0]?.plan?.name ?? 'Not assigned'}</td>
                  <td>
                    <button
                      className="small-button"
                      disabled={!canManageCompanies || actionBusy === `tenant-${tenant.id}`}
                      title={canManageCompanies ? 'Update company status' : 'Superadmin access is required'}
                      onClick={() => changeTenantStatus(tenant.id, tenant.status !== 'ACTIVE')}
                    >
                      {tenant.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <form className="form-grid form-grid-branch" onSubmit={createBranch}>
            <label>
              Branch code
              <input
                required
                value={branchForm.code}
                onChange={(event) => setBranchForm({ ...branchForm, code: event.target.value })}
              />
            </label>
            <label>
              Branch name
              <input
                required
                value={branchForm.name}
                onChange={(event) => setBranchForm({ ...branchForm, name: event.target.value })}
              />
            </label>
            <label>
              Address
              <input
                value={branchForm.address}
                onChange={(event) => setBranchForm({ ...branchForm, address: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(branchMissingReason) || actionBusy === 'branch-create'}
                title={branchMissingReason || 'Create branch'}
                type="submit"
              >
                {actionBusy === 'branch-create' ? 'Creating...' : 'Create Branch'}
              </button>
            </div>
          </form>
          {branchMissingReason ? <p className="muted form-help">{branchMissingReason}</p> : null}

          <table className="table subtable">
            <thead>
              <tr>
                <th>Branch</th>
                <th>Code</th>
                <th>Address</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {(selectedTenant?.branches ?? []).map((branch) => (
                <tr key={branch.id}>
                  <td>{branch.name}</td>
                  <td>{branch.code}</td>
                  <td>{branch.address ?? '-'}</td>
                  <td>
                    <span className={branch.active ? 'badge badge-ok' : 'badge'}>{branch.active ? 'ACTIVE' : 'INACTIVE'}</span>
                  </td>
                  <td>
                    <button
                      className="small-button"
                      disabled={
                        actionBusy === `branch-status-${branch.id}` || (!branch.active && branchLimitReached)
                      }
                      title={!branch.active && branchLimitReached ? 'Branch limit reached' : 'Update branch status'}
                      onClick={() => changeBranchStatus(branch.id, !branch.active)}
                    >
                      {actionBusy === `branch-status-${branch.id}` ? 'Updating' : branch.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Fiscal Year</h2>
              <p className="muted">Create fiscal years and choose the default year for posting and reports.</p>
            </div>
          </div>

          <form className="form-grid form-grid-fiscal" onSubmit={createFiscalYear}>
            <label>
              Label
              <input
                required
                value={fiscalYearForm.label}
                onChange={(event) => setFiscalYearForm({ ...fiscalYearForm, label: event.target.value })}
              />
            </label>
            <label>
              Start A.D.
              <input
                required
                type="date"
                value={fiscalYearForm.startAd}
                onChange={(event) => setFiscalYearForm({ ...fiscalYearForm, startAd: event.target.value })}
              />
            </label>
            <label>
              End A.D.
              <input
                required
                type="date"
                value={fiscalYearForm.endAd}
                onChange={(event) => setFiscalYearForm({ ...fiscalYearForm, endAd: event.target.value })}
              />
            </label>
            <label>
              Start B.S.
              <input
                required
                value={fiscalYearForm.startBs}
                onChange={(event) => setFiscalYearForm({ ...fiscalYearForm, startBs: event.target.value })}
              />
            </label>
            <label>
              End B.S.
              <input
                required
                value={fiscalYearForm.endBs}
                onChange={(event) => setFiscalYearForm({ ...fiscalYearForm, endBs: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={!selectedTenant || actionBusy === 'fiscal-year-create'}
                type="submit"
              >
                {actionBusy === 'fiscal-year-create' ? 'Creating...' : 'Create Fiscal Year'}
              </button>
            </div>
          </form>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Fiscal Year</th>
                <th>A.D.</th>
                <th>B.S.</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {fiscalYears.map((year) => (
                <tr key={year.id}>
                  <td>{year.label}</td>
                  <td>
                    {year.startAd.slice(0, 10)} to {year.endAd.slice(0, 10)}
                  </td>
                  <td>
                    {year.startBs} to {year.endBs}
                  </td>
                  <td>
                    {selectedTenant?.defaultFiscalYearId === year.id ? <span className="badge badge-ok">DEFAULT</span> : null}
                    {selectedTenant?.defaultFiscalYearId === year.id ? ' ' : null}
                    <span className={year.closed ? 'badge' : 'badge badge-ok'}>{year.closed ? 'CLOSED' : 'OPEN'}</span>
                  </td>
                  <td>
                    <button
                      className="small-button"
                      disabled={
                        year.closed ||
                        selectedTenant?.defaultFiscalYearId === year.id ||
                        actionBusy === `fiscal-year-${year.id}`
                      }
                      title={year.closed ? 'Reopen fiscal year before setting it as default' : 'Set as posting default'}
                      onClick={() => setDefaultFiscalYear(year.id)}
                    >
                      Set Default
                    </button>
                    {' '}
                    <button
                      className="small-button"
                      disabled={actionBusy === `fiscal-year-close-${year.id}`}
                      onClick={() => changeFiscalYearClosed(year.id, !year.closed)}
                    >
                      {actionBusy === `fiscal-year-close-${year.id}` ? 'Updating' : year.closed ? 'Reopen' : 'Close'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>User Access</h2>
              <p className="muted">Create company users and assign an existing role.</p>
            </div>
          </div>

          <form className="form-grid form-grid-user" onSubmit={createUser}>
            <label>
              Full name
              <input
                required
                value={userForm.fullName}
                onChange={(event) => setUserForm({ ...userForm, fullName: event.target.value })}
              />
            </label>
            <label>
              Email
              <input
                required
                type="email"
                value={userForm.email}
                onChange={(event) => setUserForm({ ...userForm, email: event.target.value })}
              />
            </label>
            <label>
              Password
              <input
                required
                minLength={8}
                type="password"
                value={userForm.password}
                onChange={(event) => setUserForm({ ...userForm, password: event.target.value })}
              />
            </label>
            <label>
              Role
              <select
                value={userForm.roleId || roles[0]?.id || ''}
                onChange={(event) => setUserForm({ ...userForm, roleId: event.target.value })}
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(userMissingReason) || actionBusy === 'user-create'}
                title={userMissingReason || 'Create user'}
                type="submit"
              >
                {actionBusy === 'user-create' ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
          {userMissingReason ? <p className="muted form-help">{userMissingReason}</p> : null}

          <form className="form-grid form-grid-role" onSubmit={createRole}>
            <label>
              Role name
              <input
                required
                value={roleForm.name}
                onChange={(event) => setRoleForm({ ...roleForm, name: event.target.value })}
              />
            </label>
            <label>
              Description
              <input
                value={roleForm.description}
                onChange={(event) => setRoleForm({ ...roleForm, description: event.target.value })}
              />
            </label>
            <div className="permission-picker">
              {permissions.map((permission) => (
                <label key={permission.id}>
                  <input
                    checked={roleForm.permissionKeys.includes(permission.key)}
                    onChange={() => toggleRolePermission(permission.key)}
                    type="checkbox"
                  />
                  {permission.key}
                </label>
              ))}
            </div>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(roleMissingReason) || actionBusy === 'role-create'}
                title={roleMissingReason || 'Create role'}
                type="submit"
              >
                {actionBusy === 'role-create' ? 'Creating...' : 'Create Role'}
              </button>
            </div>
          </form>
          {roleMissingReason ? <p className="muted form-help">{roleMissingReason}</p> : null}

          <form className="form-grid form-grid-password" onSubmit={resetUserPassword}>
            <label>
              User
              <select
                required
                value={userPasswordForm.userId}
                onChange={(event) => setUserPasswordForm({ ...userPasswordForm, userId: event.target.value })}
              >
                <option value="">Select user</option>
                {tenantUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.fullName} - {user.email}
                  </option>
                ))}
              </select>
            </label>
            <label>
              New password
              <input
                required
                minLength={8}
                type="password"
                value={userPasswordForm.password}
                onChange={(event) => setUserPasswordForm({ ...userPasswordForm, password: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={!userPasswordForm.userId || actionBusy === 'user-password'}
                type="submit"
              >
                {actionBusy === 'user-password' ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>

          <table className="table subtable">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Roles</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {tenantUsers.map((user) => (
                <tr key={user.id}>
                  <td>{user.fullName}</td>
                  <td>{user.email}</td>
                  <td>{user.userRoles.map((entry) => entry.role.name).join(', ') || '-'}</td>
                  <td>
                    <span className={user.active ? 'badge badge-ok' : 'badge'}>{user.active ? 'ACTIVE' : 'INACTIVE'}</span>
                  </td>
                  <td>
                    <button
                      className="small-button"
                      disabled={actionBusy === `user-status-${user.id}` || (!user.active && userLimitReached)}
                      title={!user.active && userLimitReached ? 'User limit reached' : 'Update user status'}
                      onClick={() => changeUserStatus(user.id, !user.active)}
                    >
                      {user.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Role</th>
                <th>Permissions</th>
                <th>System</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr key={role.id}>
                  <td>{role.name}</td>
                  <td>{role.permissions?.length ?? 0}</td>
                  <td>{role.system ? 'YES' : 'NO'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Create Company</h2>
              <p className="muted">Provision a tenant, default branch, admin user, default modules, and starter license.</p>
            </div>
          </div>

          <form className="form-grid" onSubmit={createTenant}>
            <label>
              Company name
              <input
                required
                value={tenantForm.name}
                onChange={(event) => setTenantForm({ ...tenantForm, name: event.target.value })}
              />
            </label>
            <label>
              Legal name
              <input
                value={tenantForm.legalName}
                onChange={(event) => setTenantForm({ ...tenantForm, legalName: event.target.value })}
              />
            </label>
            <label>
              PAN/VAT
              <input
                value={tenantForm.panVatNumber}
                onChange={(event) => setTenantForm({ ...tenantForm, panVatNumber: event.target.value })}
              />
            </label>
            <label>
              Calendar
              <select
                value={tenantForm.defaultCalendar}
                onChange={(event) => setTenantForm({ ...tenantForm, defaultCalendar: event.target.value })}
              >
                <option value="BOTH">B.S. + A.D.</option>
                <option value="BS">B.S.</option>
                <option value="AD">A.D.</option>
              </select>
            </label>
            <label>
              Admin email
              <input
                required
                type="email"
                value={tenantForm.adminEmail}
                onChange={(event) => setTenantForm({ ...tenantForm, adminEmail: event.target.value })}
              />
            </label>
            <label>
              Admin name
              <input
                required
                value={tenantForm.adminName}
                onChange={(event) => setTenantForm({ ...tenantForm, adminName: event.target.value })}
              />
            </label>
            <label>
              Admin password
              <input
                required
                minLength={8}
                type="password"
                value={tenantForm.adminPassword}
                onChange={(event) => setTenantForm({ ...tenantForm, adminPassword: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(tenantMissingReason) || actionBusy === 'tenant-create'}
                title={tenantMissingReason || 'Create company'}
                type="submit"
              >
                {actionBusy === 'tenant-create' ? 'Creating...' : 'Create Company'}
              </button>
            </div>
          </form>
          {tenantMissingReason ? <p className="muted form-help">{tenantMissingReason}</p> : null}
        </section>

        <section className="section-block">
          <table className="table">
            <thead>
              <tr>
                <th>Control</th>
                <th>Limit</th>
                <th>Status</th>
                <th>Owner</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><Building2 size={16} /> Branches</td>
                <td>{activeLicense?.plan?.branchLimit ?? '-'}</td>
                <td className="status">{selectedTenant?.branches?.length ?? 0} configured</td>
                <td>Superadmin</td>
              </tr>
              <tr>
                <td><ReceiptText size={16} /> VAT Billing</td>
                <td>IRD/CBMS-ready</td>
                <td className="status">{selectedTenant?.panVatNumber ? 'PAN/VAT set' : 'Pending'}</td>
                <td>Accounting</td>
              </tr>
              <tr>
                <td><CalendarDays size={16} /> Calendar</td>
                <td>B.S. + A.D.</td>
                <td className="status">{selectedTenant?.defaultCalendar ?? 'BOTH'}</td>
                <td>Tenant</td>
              </tr>
              <tr>
                <td><PackageCheck size={16} /> POS Terminals</td>
                <td>{activeLicense?.plan?.posTerminalLimit ?? '-'}</td>
                <td className="status">
                  {activePosTerminalCount} active / {activeLicense?.plan?.posTerminalLimit ?? '-'} allowed
                </td>
                <td>License</td>
              </tr>
              <tr>
                <td><ShieldCheck size={16} /> RBAC</td>
                <td>{activeLicense?.plan?.userLimit ?? '-'}</td>
                <td className="status">Enforced by API</td>
                <td>Developer Panel</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>License Control</h2>
              <p className="muted">Assign or renew the license for the selected company.</p>
            </div>
          </div>

          <form className="form-grid form-grid-license" onSubmit={assignLicense}>
            <label>
              Plan
              <select
                required
                value={licenseForm.planId}
                onChange={(event) => setLicenseForm({ ...licenseForm, planId: event.target.value })}
              >
                {data.plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Starts
              <input
                required
                type="date"
                value={licenseForm.startsAt}
                onChange={(event) => setLicenseForm({ ...licenseForm, startsAt: event.target.value })}
              />
            </label>
            <label>
              Expires
              <input
                required
                type="date"
                value={licenseForm.expiresAt}
                onChange={(event) => setLicenseForm({ ...licenseForm, expiresAt: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(licenseMissingReason) || actionBusy === 'license-assign'}
                title={licenseMissingReason || 'Assign license'}
                type="submit"
              >
                {actionBusy === 'license-assign' ? 'Saving...' : 'Assign License'}
              </button>
            </div>
          </form>
          {licenseMissingReason ? <p className="muted form-help">{licenseMissingReason}</p> : null}

          <table className="table subtable">
            <thead>
              <tr>
                <th>Current Plan</th>
                <th>Status</th>
                <th>Expires</th>
                <th>Limits</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{activeLicense?.plan?.name ?? 'Not assigned'}</td>
                <td>{activeLicense?.status ?? '-'}</td>
                <td>{activeLicense?.expiresAt ? activeLicense.expiresAt.slice(0, 10) : '-'}</td>
                <td>
                  Users {activeLicense?.plan?.userLimit ?? '-'} / Branches {activeLicense?.plan?.branchLimit ?? '-'} /
                  POS {activeLicense?.plan?.posTerminalLimit ?? '-'}
                </td>
              </tr>
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>POS Terminal</th>
                <th>Last Seen</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {posTerminals.length ? (
                posTerminals.map((terminal) => (
                  <tr key={terminal.id}>
                    <td>{terminal.terminalId}</td>
                    <td>{terminal.lastSeenAt.slice(0, 19).replace('T', ' ')}</td>
                    <td>
                      <span className={terminal.active ? 'badge badge-ok' : 'badge'}>
                        {terminal.active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="small-button"
                        disabled={
                          actionBusy === `pos-terminal-${terminal.id}` || (!terminal.active && posTerminalLimitReached)
                        }
                        onClick={() => changePosTerminalStatus(terminal.id, !terminal.active)}
                        title={!terminal.active && posTerminalLimitReached ? 'POS terminal limit reached' : 'Update POS terminal'}
                      >
                        {actionBusy === `pos-terminal-${terminal.id}`
                          ? 'Updating'
                          : terminal.active
                            ? 'Deactivate'
                            : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td>No terminals synced</td>
                  <td>-</td>
                  <td>-</td>
                  <td>-</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Module Control</h2>
              <p className="muted">Enable or disable add-ons for the selected company.</p>
            </div>
          </div>

          <section className="grid">
            {moduleCards.map((module) => (
              <article className="card module-card" key={module.key}>
                <div>
                  <h3>{module.name}</h3>
                  <p className={module.enabled ? 'status' : 'muted'}>{module.label}</p>
                </div>
                <button
                  className={module.enabled ? 'toggle-button active' : 'toggle-button'}
                  disabled={
                    !selectedTenant ||
                    actionBusy === `module-${module.key}` ||
                    (module.enabled && Boolean(moduleDisableReason(module.key)))
                  }
                  onClick={() => toggleTenantModule(module.key, !module.enabled)}
                  title={module.enabled ? moduleDisableReason(module.key) || 'Disable module' : 'Enable module'}
                >
                  {module.enabled ? 'On' : 'Off'}
                </button>
              </article>
            ))}
          </section>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Accounting Setup</h2>
              <p className="muted">Create and review chart-of-account ledgers for the selected company.</p>
            </div>
          </div>

          <form className="form-grid form-grid-account" onSubmit={createAccount}>
            <label>
              Code
              <input
                required
                value={accountForm.code}
                onChange={(event) => setAccountForm({ ...accountForm, code: event.target.value })}
              />
            </label>
            <label>
              Account name
              <input
                required
                value={accountForm.name}
                onChange={(event) => setAccountForm({ ...accountForm, name: event.target.value })}
              />
            </label>
            <label>
              Type
              <select
                value={accountForm.type}
                onChange={(event) => setAccountForm({ ...accountForm, type: event.target.value })}
              >
                <option value="ASSET">Asset</option>
                <option value="LIABILITY">Liability</option>
                <option value="EQUITY">Equity</option>
                <option value="INCOME">Income</option>
                <option value="EXPENSE">Expense</option>
              </select>
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(accountMissingReason) || actionBusy === 'account-create'}
                title={accountMissingReason || 'Create account'}
                type="submit"
              >
                {actionBusy === 'account-create' ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
          {accountMissingReason ? <p className="muted form-help">{accountMissingReason}</p> : null}

          <table className="table subtable">
            <thead>
              <tr>
                <th>Code</th>
                <th>Account</th>
                <th>Type</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id}>
                  <td>{account.code}</td>
                  <td>{account.name}</td>
                  <td>{account.type}</td>
                  <td>
                    <span className={account.active ? 'badge badge-ok' : 'badge'}>
                      {account.active ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </td>
                  <td>
                    <button
                      className="small-button"
                      disabled={actionBusy === `account-status-${account.id}`}
                      onClick={() => changeAccountStatus(account.id, !account.active)}
                    >
                      {account.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Party Setup</h2>
              <p className="muted">Create VAT/PAN-ready customer and vendor records for invoices and VAT books.</p>
            </div>
          </div>

          <form className="form-grid form-grid-party" onSubmit={createParty}>
            <label>
              Type
              <select
                value={partyForm.kind}
                onChange={(event) => setPartyForm({ ...partyForm, kind: event.target.value })}
              >
                <option value="customer">Customer</option>
                <option value="vendor">Vendor</option>
              </select>
            </label>
            <label>
              Name
              <input
                required
                value={partyForm.name}
                onChange={(event) => setPartyForm({ ...partyForm, name: event.target.value })}
              />
            </label>
            <label>
              PAN/VAT
              <input
                value={partyForm.panVatNo}
                onChange={(event) => setPartyForm({ ...partyForm, panVatNo: event.target.value })}
              />
            </label>
            <label>
              Address
              <input
                value={partyForm.address}
                onChange={(event) => setPartyForm({ ...partyForm, address: event.target.value })}
              />
            </label>
            <label>
              Phone
              <input
                value={partyForm.phone}
                onChange={(event) => setPartyForm({ ...partyForm, phone: event.target.value })}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={partyForm.email}
                onChange={(event) => setPartyForm({ ...partyForm, email: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(partyMissingReason) || actionBusy === 'party-create'}
                title={partyMissingReason || 'Create party'}
                type="submit"
              >
                {actionBusy === 'party-create' ? 'Creating...' : 'Create Party'}
              </button>
            </div>
          </form>
          {partyMissingReason ? <p className="muted form-help">{partyMissingReason}</p> : null}

          <table className="table subtable">
            <thead>
              <tr>
                <th>Customer</th>
                <th>PAN/VAT</th>
                <th>Phone</th>
                <th>Email</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((party) => (
                <tr key={party.id}>
                  <td>{party.name}</td>
                  <td>{party.panVatNo ?? '-'}</td>
                  <td>{party.phone ?? '-'}</td>
                  <td>{party.email ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Vendor</th>
                <th>PAN/VAT</th>
                <th>Phone</th>
                <th>Email</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((party) => (
                <tr key={party.id}>
                  <td>{party.name}</td>
                  <td>{party.panVatNo ?? '-'}</td>
                  <td>{party.phone ?? '-'}</td>
                  <td>{party.email ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Invoice Posting</h2>
              <p className="muted">Post a single-line sales or purchase invoice into accounting journals.</p>
            </div>
          </div>

          <form className="form-grid form-grid-invoice" noValidate onSubmit={createInvoice}>
            <label>
              Type
              <select
                value={invoiceForm.kind}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, kind: event.target.value, partyId: '' })}
              >
                <option value="sales">Sales</option>
                <option value="purchase">Purchase</option>
              </select>
            </label>
            <label>
              Invoice No.
              <input
                required
                value={invoiceForm.invoiceNo}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, invoiceNo: event.target.value })}
              />
            </label>
            <label>
              Date A.D.
              <input
                required
                type="date"
                value={invoiceForm.dateAd}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, dateAd: event.target.value })}
              />
            </label>
            <label>
              Date B.S.
              <input
                value={invoiceForm.dateBs}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, dateBs: event.target.value })}
              />
            </label>
            <label>
              {invoiceForm.kind === 'sales' ? 'Customer' : 'Vendor'}
              <select
                required
                value={invoicePartyId}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, partyId: event.target.value })}
              >
                <option value="">Select</option>
                {(invoiceForm.kind === 'sales' ? customers : vendors).map((party) => (
                  <option key={party.id} value={party.id}>
                    {party.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Item
              <select
                required
                value={invoiceItemId}
                onChange={(event) => {
                  const item = items.find((entry) => entry.id === event.target.value);
                  setInvoiceForm({
                    ...invoiceForm,
                    itemId: event.target.value,
                    rate: invoiceForm.kind === 'sales' ? item?.saleRate ?? invoiceForm.rate : item?.purchaseRate ?? invoiceForm.rate,
                    vatRate: item?.vatRate ?? invoiceForm.vatRate,
                  });
                }}
              >
                <option value="">Select</option>
                {activeItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.sku} - {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Warehouse
              <select
                required
                value={invoiceWarehouseId}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, warehouseId: event.target.value })}
              >
                <option value="">Select</option>
                {activeWarehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code} - {warehouse.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Qty
              <input
                required
                min="0.001"
                step="0.001"
                type="number"
                value={invoiceForm.quantity}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, quantity: event.target.value })}
              />
            </label>
            <label>
              Rate
              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={invoiceRate}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, rate: event.target.value })}
              />
            </label>
            <label>
              VAT %
              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={invoiceVatRate}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, vatRate: event.target.value })}
              />
            </label>
            <label>
              {invoiceForm.kind === 'sales' ? 'Debit A/C' : 'Credit A/C'}
              <select
                required
                value={invoiceForm.kind === 'sales' ? receivableAccountId : payableAccountId}
                onChange={(event) =>
                  setInvoiceForm(
                    invoiceForm.kind === 'sales'
                      ? { ...invoiceForm, receivableAccountId: event.target.value }
                      : { ...invoiceForm, payableAccountId: event.target.value },
                  )
                }
              >
                <option value="">Select</option>
                {(invoiceForm.kind === 'sales' ? assetAccounts : liabilityAccounts).map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} - {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {invoiceForm.kind === 'sales' ? 'Income A/C' : 'Expense A/C'}
              <select
                required
                value={invoiceForm.kind === 'sales' ? salesAccountId : purchaseAccountId}
                onChange={(event) =>
                  setInvoiceForm(
                    invoiceForm.kind === 'sales'
                      ? { ...invoiceForm, salesAccountId: event.target.value }
                      : { ...invoiceForm, purchaseAccountId: event.target.value },
                  )
                }
              >
                <option value="">Select</option>
                {(invoiceForm.kind === 'sales' ? incomeAccounts : expenseAccounts).map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} - {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              VAT A/C
              <select
                required
                value={invoiceForm.kind === 'sales' ? vatPayableAccountId : vatReceivableAccountId}
                onChange={(event) =>
                  setInvoiceForm(
                    invoiceForm.kind === 'sales'
                      ? { ...invoiceForm, vatPayableAccountId: event.target.value }
                      : { ...invoiceForm, vatReceivableAccountId: event.target.value },
                  )
                }
              >
                <option value="">Select</option>
                {(invoiceForm.kind === 'sales' ? liabilityAccounts : assetAccounts).map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} - {account.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(invoiceMissingReason) || actionBusy === 'invoice-create'}
                type="submit"
                title={invoiceMissingReason || 'Post invoice'}
              >
                {actionBusy === 'invoice-create' ? 'Posting...' : 'Post Invoice'}
              </button>
            </div>
          </form>
          {invoiceMissingReason ? <p className="muted form-help">{invoiceMissingReason}</p> : null}
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Receipt & Payment</h2>
              <p className="muted">Post customer receipts and vendor payments into accounting journals.</p>
            </div>
          </div>

          <form className="form-grid form-grid-settlement" noValidate onSubmit={createSettlement}>
            <label>
              Type
              <select
                value={settlementForm.kind}
                onChange={(event) => setSettlementForm({ ...settlementForm, kind: event.target.value })}
              >
                <option value="receipt">Receipt</option>
                <option value="payment">Payment</option>
              </select>
            </label>
            <label>
              Voucher No.
              <input
                value={settlementForm.voucherNo}
                onChange={(event) => setSettlementForm({ ...settlementForm, voucherNo: event.target.value })}
              />
            </label>
            <label>
              Date A.D.
              <input
                type="date"
                value={settlementForm.dateAd}
                onChange={(event) => setSettlementForm({ ...settlementForm, dateAd: event.target.value })}
              />
            </label>
            <label>
              Amount
              <input
                min="0.01"
                step="0.01"
                type="number"
                value={settlementForm.amount}
                onChange={(event) => setSettlementForm({ ...settlementForm, amount: event.target.value })}
              />
            </label>
            <label>
              Cash/Bank A/C
              <select
                value={cashAccountId}
                onChange={(event) => setSettlementForm({ ...settlementForm, cashAccountId: event.target.value })}
              >
                <option value="">Select</option>
                {assetAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} - {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {settlementForm.kind === 'receipt' ? 'Receivable A/C' : 'Payable A/C'}
              <select
                value={settlementForm.kind === 'receipt' ? settlementReceivableAccountId : settlementPayableAccountId}
                onChange={(event) =>
                  setSettlementForm(
                    settlementForm.kind === 'receipt'
                      ? { ...settlementForm, receivableAccountId: event.target.value }
                      : { ...settlementForm, payableAccountId: event.target.value },
                  )
                }
              >
                <option value="">Select</option>
                {(settlementForm.kind === 'receipt' ? assetAccounts : liabilityAccounts).map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} - {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Narration
              <input
                value={settlementForm.narration}
                onChange={(event) => setSettlementForm({ ...settlementForm, narration: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(settlementMissingReason) || actionBusy === 'settlement-create'}
                title={settlementMissingReason || 'Post voucher'}
                type="submit"
              >
                {actionBusy === 'settlement-create' ? 'Posting...' : 'Post Voucher'}
              </button>
            </div>
          </form>
          {settlementMissingReason ? <p className="muted form-help">{settlementMissingReason}</p> : null}
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Journal Voucher</h2>
              <p className="muted">Post manual debit and credit adjustments into the selected fiscal year.</p>
            </div>
          </div>

          <form className="form-grid form-grid-journal" noValidate onSubmit={createJournal}>
            <label>
              Voucher No.
              <input
                value={journalForm.voucherNo}
                onChange={(event) => setJournalForm({ ...journalForm, voucherNo: event.target.value })}
              />
            </label>
            <label>
              Date A.D.
              <input
                type="date"
                value={journalForm.dateAd}
                onChange={(event) => setJournalForm({ ...journalForm, dateAd: event.target.value })}
              />
            </label>
            <label>
              Debit A/C
              <select
                value={journalForm.debitAccountId}
                onChange={(event) => setJournalForm({ ...journalForm, debitAccountId: event.target.value })}
              >
                <option value="">Select</option>
                {activeAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} - {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Credit A/C
              <select
                value={journalForm.creditAccountId}
                onChange={(event) => setJournalForm({ ...journalForm, creditAccountId: event.target.value })}
              >
                <option value="">Select</option>
                {activeAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} - {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Amount
              <input
                min="0.01"
                step="0.01"
                type="number"
                value={journalForm.amount}
                onChange={(event) => setJournalForm({ ...journalForm, amount: event.target.value })}
              />
            </label>
            <label>
              Narration
              <input
                value={journalForm.narration}
                onChange={(event) => setJournalForm({ ...journalForm, narration: event.target.value })}
              />
            </label>
            <label>
              Memo
              <input value={journalForm.memo} onChange={(event) => setJournalForm({ ...journalForm, memo: event.target.value })} />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(journalMissingReason) || actionBusy === 'journal-create'}
                title={journalMissingReason || 'Post journal voucher'}
                type="submit"
              >
                {actionBusy === 'journal-create' ? 'Posting...' : 'Post Journal'}
              </button>
            </div>
          </form>
          {journalMissingReason ? <p className="muted form-help">{journalMissingReason}</p> : null}
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Accounting Reports</h2>
              <p className="muted">Review posted invoices and current trial balance for the selected fiscal year.</p>
            </div>
            <button
              className="icon-button"
              disabled={!selectedTenant || actionBusy === 'reports-refresh'}
              onClick={async () => {
                if (!session || !selectedTenant) return;
                setActionBusy('reports-refresh');
                try {
                  await loadReports(session.token, selectedTenant.id, selectedTenant.defaultFiscalYearId);
                  await loadGeneralLedger(
                    session.token,
                    selectedTenant.id,
                    selectedTenant.defaultFiscalYearId,
                    ledgerAccountId,
                  );
                } finally {
                  setActionBusy('');
                }
              }}
              type="button"
            >
              <RefreshCw size={16} />
            </button>
          </div>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Journal Voucher</th>
                <th>Date</th>
                <th>Source</th>
                <th>Narration</th>
                <th>Debit</th>
                <th>Credit</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {journalRegister.slice(0, 12).map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.voucherNo}</td>
                  <td>{entry.dateAd.slice(0, 10)}</td>
                  <td>{entry.source}</td>
                  <td>{entry.narration ?? '-'}</td>
                  <td>{formatAmount(entry.debit)}</td>
                  <td>{formatAmount(entry.credit)}</td>
                  <td>
                    <span className={entry.posted ? 'badge badge-ok' : 'badge'}>{entry.posted ? 'POSTED' : 'DRAFT'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Cash/Bank Book</th>
                <th>Date</th>
                <th>Source</th>
                <th>Account</th>
                <th>Receipt</th>
                <th>Payment</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {cashBook.slice(-12).map((line) => (
                <tr key={line.id}>
                  <td>{line.voucherNo}</td>
                  <td>{line.dateAd.slice(0, 10)}</td>
                  <td>{line.source}</td>
                  <td>{line.account ? `${line.account.code} - ${line.account.name}` : '-'}</td>
                  <td>{formatAmount(line.receipt)}</td>
                  <td>{formatAmount(line.payment)}</td>
                  <td>{formatAmount(line.balance)}</td>
                </tr>
              ))}
              <tr>
                <td>Total</td>
                <td>-</td>
                <td>-</td>
                <td>-</td>
                <td>{formatAmount(cashBookReceiptTotal)}</td>
                <td>{formatAmount(cashBookPaymentTotal)}</td>
                <td>{formatAmount(cashBookReceiptTotal - cashBookPaymentTotal)}</td>
              </tr>
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Sales Invoice</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Total</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {salesInvoices.slice(0, 8).map((invoice) => (
                <tr key={invoice.id}>
                  <td>{invoice.invoiceNo}</td>
                  <td>{invoice.customer.name}</td>
                  <td>{invoice.dateAd.slice(0, 10)}</td>
                  <td>{formatAmount(invoice.total)}</td>
                  <td>
                    <span className={invoice.status === 'POSTED' ? 'badge badge-ok' : 'badge'}>{invoice.status}</span>
                  </td>
                  <td>
                    <button
                      className="small-button"
                      disabled={invoice.status === 'CANCELLED' || actionBusy === `invoice-cancel-${invoice.id}`}
                      onClick={() => cancelInvoice('sales', invoice.id)}
                    >
                      {actionBusy === `invoice-cancel-${invoice.id}` ? 'Cancelling' : 'Cancel'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Purchase Invoice</th>
                <th>Vendor</th>
                <th>Date</th>
                <th>Total</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {purchaseInvoices.slice(0, 8).map((invoice) => (
                <tr key={invoice.id}>
                  <td>{invoice.invoiceNo}</td>
                  <td>{invoice.vendor.name}</td>
                  <td>{invoice.dateAd.slice(0, 10)}</td>
                  <td>{formatAmount(invoice.total)}</td>
                  <td>
                    <span className={invoice.status === 'POSTED' ? 'badge badge-ok' : 'badge'}>{invoice.status}</span>
                  </td>
                  <td>
                    <button
                      className="small-button"
                      disabled={invoice.status === 'CANCELLED' || actionBusy === `invoice-cancel-${invoice.id}`}
                      onClick={() => cancelInvoice('purchase', invoice.id)}
                    >
                      {actionBusy === `invoice-cancel-${invoice.id}` ? 'Cancelling' : 'Cancel'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Narration</th>
              </tr>
            </thead>
            <tbody>
              {receipts.slice(0, 8).map((voucher) => (
                <tr key={voucher.id}>
                  <td>{voucher.voucherNo}</td>
                  <td>{voucher.dateAd.slice(0, 10)}</td>
                  <td>{formatAmount(voucher.amount)}</td>
                  <td>{voucher.narration ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Payment</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Narration</th>
              </tr>
            </thead>
            <tbody>
              {payments.slice(0, 8).map((voucher) => (
                <tr key={voucher.id}>
                  <td>{voucher.voucherNo}</td>
                  <td>{voucher.dateAd.slice(0, 10)}</td>
                  <td>{formatAmount(voucher.amount)}</td>
                  <td>{voucher.narration ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Sales VAT Book</th>
                <th>PAN/VAT</th>
                <th>Date</th>
                <th>Taxable</th>
                <th>VAT</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {salesVatBook.slice(0, 8).map((row) => (
                <tr key={row.invoiceId}>
                  <td>
                    {row.invoiceNo} - {row.partyName}
                  </td>
                  <td>{row.panVatNo ?? '-'}</td>
                  <td>{row.dateAd.slice(0, 10)}</td>
                  <td>{formatAmount(row.taxableAmount)}</td>
                  <td>{formatAmount(row.vatAmount)}</td>
                  <td>{formatAmount(row.total)}</td>
                </tr>
              ))}
              <tr>
                <td>Total</td>
                <td>-</td>
                <td>-</td>
                <td>{formatAmount(salesVatTotals.taxableAmount)}</td>
                <td>{formatAmount(salesVatTotals.vatAmount)}</td>
                <td>{formatAmount(salesVatTotals.total)}</td>
              </tr>
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Purchase VAT Book</th>
                <th>PAN/VAT</th>
                <th>Date</th>
                <th>Taxable</th>
                <th>VAT</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {purchaseVatBook.slice(0, 8).map((row) => (
                <tr key={row.invoiceId}>
                  <td>
                    {row.invoiceNo} - {row.partyName}
                  </td>
                  <td>{row.panVatNo ?? '-'}</td>
                  <td>{row.dateAd.slice(0, 10)}</td>
                  <td>{formatAmount(row.taxableAmount)}</td>
                  <td>{formatAmount(row.vatAmount)}</td>
                  <td>{formatAmount(row.total)}</td>
                </tr>
              ))}
              <tr>
                <td>Total</td>
                <td>-</td>
                <td>-</td>
                <td>{formatAmount(purchaseVatTotals.taxableAmount)}</td>
                <td>{formatAmount(purchaseVatTotals.vatAmount)}</td>
                <td>{formatAmount(purchaseVatTotals.total)}</td>
              </tr>
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Account</th>
                <th>Type</th>
                <th>Debit</th>
                <th>Credit</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {trialBalance.map((row) => (
                <tr key={row.accountId}>
                  <td>
                    {row.code} - {row.name}
                  </td>
                  <td>{row.type}</td>
                  <td>{formatAmount(row.debit)}</td>
                  <td>{formatAmount(row.credit)}</td>
                  <td>{formatAmount(row.balance)}</td>
                </tr>
              ))}
              <tr>
                <td>Total</td>
                <td>Trial</td>
                <td>{formatAmount(trialDebitTotal)}</td>
                <td>{formatAmount(trialCreditTotal)}</td>
                <td>{formatAmount(trialDebitTotal - trialCreditTotal)}</td>
              </tr>
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Profit & Loss</th>
                <th>Type</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {statementTotals.profitAndLoss.rows.map((row) => (
                <tr key={row.accountId}>
                  <td>
                    {row.code} - {row.name}
                  </td>
                  <td>{row.type}</td>
                  <td>{formatAmount(row.amount)}</td>
                </tr>
              ))}
              <tr>
                <td>Income</td>
                <td>Total</td>
                <td>{formatAmount(statementTotals.profitAndLoss.totals.income)}</td>
              </tr>
              <tr>
                <td>Expense</td>
                <td>Total</td>
                <td>{formatAmount(statementTotals.profitAndLoss.totals.expense)}</td>
              </tr>
              <tr>
                <td>Net Profit</td>
                <td>Result</td>
                <td>{formatAmount(statementTotals.profitAndLoss.totals.netProfit)}</td>
              </tr>
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Balance Sheet</th>
                <th>Type</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {statementTotals.balanceSheet.rows.map((row) => (
                <tr key={row.accountId}>
                  <td>
                    {row.code} - {row.name}
                  </td>
                  <td>{row.type}</td>
                  <td>{formatAmount(row.amount)}</td>
                </tr>
              ))}
              <tr>
                <td>Assets</td>
                <td>Total</td>
                <td>{formatAmount(statementTotals.balanceSheet.totals.assets)}</td>
              </tr>
              <tr>
                <td>Liabilities</td>
                <td>Total</td>
                <td>{formatAmount(statementTotals.balanceSheet.totals.liabilities)}</td>
              </tr>
              <tr>
                <td>Equity</td>
                <td>Total</td>
                <td>{formatAmount(statementTotals.balanceSheet.totals.equity)}</td>
              </tr>
              <tr>
                <td>Retained Earnings</td>
                <td>Current FY</td>
                <td>{formatAmount(statementTotals.balanceSheet.totals.retainedEarnings)}</td>
              </tr>
              <tr>
                <td>Liabilities + Equity</td>
                <td>Total</td>
                <td>{formatAmount(statementTotals.balanceSheet.totals.liabilitiesAndEquity)}</td>
              </tr>
            </tbody>
          </table>

          <div className="report-toolbar">
            <label>
              General Ledger
              <select value={ledgerAccountId} onChange={(event) => setLedgerAccountId(event.target.value)}>
                <option value="">Select account</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} - {account.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Date</th>
                <th>Voucher</th>
                <th>Source</th>
                <th>Opposite A/C</th>
                <th>Debit</th>
                <th>Credit</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {generalLedger.slice(0, 20).map((line) => (
                <tr key={line.id}>
                  <td>{line.dateAd.slice(0, 10)}</td>
                  <td>{line.voucherNo}</td>
                  <td>{line.source}</td>
                  <td>{line.oppositeAccount ? `${line.oppositeAccount.code} - ${line.oppositeAccount.name}` : '-'}</td>
                  <td>{formatAmount(line.debit)}</td>
                  <td>{formatAmount(line.credit)}</td>
                  <td>{formatAmount(line.balance)}</td>
                </tr>
              ))}
              <tr>
                <td>Total</td>
                <td>-</td>
                <td>-</td>
                <td>-</td>
                <td>{formatAmount(ledgerDebitTotal)}</td>
                <td>{formatAmount(ledgerCreditTotal)}</td>
                <td>{formatAmount(ledgerDebitTotal - ledgerCreditTotal)}</td>
              </tr>
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Activity</th>
                <th>Entity</th>
                <th>User</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.slice(0, 12).map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.action}</td>
                  <td>
                    {entry.entity}
                    {entry.entityId ? ` ${entry.entityId.slice(0, 8)}` : ''}
                  </td>
                  <td>{entry.user?.email ?? 'System'}</td>
                  <td>{entry.createdAt.slice(0, 19).replace('T', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Inventory Setup</h2>
              <p className="muted">Create stock items and warehouse locations for the selected company.</p>
            </div>
          </div>

          <form className="form-grid form-grid-item" onSubmit={createItem}>
            <label>
              SKU
              <input
                required
                value={itemForm.sku}
                onChange={(event) => setItemForm({ ...itemForm, sku: event.target.value })}
              />
            </label>
            <label>
              Item name
              <input
                required
                value={itemForm.name}
                onChange={(event) => setItemForm({ ...itemForm, name: event.target.value })}
              />
            </label>
            <label>
              Unit
              <input
                required
                value={itemForm.unit}
                onChange={(event) => setItemForm({ ...itemForm, unit: event.target.value })}
              />
            </label>
            <label>
              Sale rate
              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={itemForm.saleRate}
                onChange={(event) => setItemForm({ ...itemForm, saleRate: event.target.value })}
              />
            </label>
            <label>
              Purchase rate
              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={itemForm.purchaseRate}
                onChange={(event) => setItemForm({ ...itemForm, purchaseRate: event.target.value })}
              />
            </label>
            <label>
              VAT %
              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={itemForm.vatRate}
                onChange={(event) => setItemForm({ ...itemForm, vatRate: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(itemMissingReason) || actionBusy === 'item-create'}
                title={itemMissingReason || 'Create item'}
                type="submit"
              >
                {actionBusy === 'item-create' ? 'Creating...' : 'Create Item'}
              </button>
            </div>
          </form>
          {itemMissingReason ? <p className="muted form-help">{itemMissingReason}</p> : null}

          <form className="form-grid form-grid-warehouse" onSubmit={createWarehouse}>
            <label>
              Warehouse code
              <input
                required
                value={warehouseForm.code}
                onChange={(event) => setWarehouseForm({ ...warehouseForm, code: event.target.value })}
              />
            </label>
            <label>
              Warehouse name
              <input
                required
                value={warehouseForm.name}
                onChange={(event) => setWarehouseForm({ ...warehouseForm, name: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={Boolean(warehouseMissingReason) || actionBusy === 'warehouse-create'}
                title={warehouseMissingReason || 'Create warehouse'}
                type="submit"
              >
                {actionBusy === 'warehouse-create' ? 'Creating...' : 'Create Warehouse'}
              </button>
            </div>
          </form>
          {warehouseMissingReason ? <p className="muted form-help">{warehouseMissingReason}</p> : null}

          <form className="form-grid form-grid-stock" noValidate onSubmit={createStockAdjustment}>
            <label>
              Item
              <select value={stockItemId} onChange={(event) => setStockForm({ ...stockForm, itemId: event.target.value })}>
                <option value="">Select</option>
                {activeItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.sku} - {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Warehouse
              <select
                value={stockWarehouseId}
                onChange={(event) => setStockForm({ ...stockForm, warehouseId: event.target.value })}
              >
                <option value="">Select</option>
                {activeWarehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code} - {warehouse.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Qty +/-
              <input
                step="0.001"
                type="number"
                value={stockForm.quantity}
                onChange={(event) => setStockForm({ ...stockForm, quantity: event.target.value })}
              />
            </label>
            <label>
              Date A.D.
              <input
                type="date"
                value={stockForm.dateAd}
                onChange={(event) => setStockForm({ ...stockForm, dateAd: event.target.value })}
              />
            </label>
            <label>
              Reference
              <input
                value={stockForm.reference}
                onChange={(event) => setStockForm({ ...stockForm, reference: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={actionBusy === 'stock-adjust'}
                title={stockMissingReason || 'Post stock adjustment'}
                type="submit"
              >
                {actionBusy === 'stock-adjust' ? 'Posting...' : 'Post Stock'}
              </button>
            </div>
          </form>
          {stockMissingReason ? <p className="muted form-help">{stockMissingReason}</p> : null}

          <form className="form-grid form-grid-transfer" noValidate onSubmit={createStockTransfer}>
            <label>
              Item
              <select
                value={transferItemId}
                onChange={(event) => setStockTransferForm({ ...stockTransferForm, itemId: event.target.value })}
              >
                <option value="">Select</option>
                {activeItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.sku} - {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              From
              <select
                value={transferFromWarehouseId}
                onChange={(event) => setStockTransferForm({ ...stockTransferForm, fromWarehouseId: event.target.value })}
              >
                <option value="">Select</option>
                {activeWarehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code} - {warehouse.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              To
              <select
                value={transferToWarehouseId}
                onChange={(event) => setStockTransferForm({ ...stockTransferForm, toWarehouseId: event.target.value })}
              >
                <option value="">Select</option>
                {activeWarehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code} - {warehouse.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Qty
              <input
                min="0.001"
                step="0.001"
                type="number"
                value={stockTransferForm.quantity}
                onChange={(event) => setStockTransferForm({ ...stockTransferForm, quantity: event.target.value })}
              />
            </label>
            <label>
              Date A.D.
              <input
                type="date"
                value={stockTransferForm.dateAd}
                onChange={(event) => setStockTransferForm({ ...stockTransferForm, dateAd: event.target.value })}
              />
            </label>
            <label>
              Reference
              <input
                value={stockTransferForm.reference}
                onChange={(event) => setStockTransferForm({ ...stockTransferForm, reference: event.target.value })}
              />
            </label>
            <div className="form-actions">
              <button
                className="primary-button"
                disabled={actionBusy === 'stock-transfer'}
                title={stockTransferMissingReason || 'Post stock transfer'}
                type="submit"
              >
                {actionBusy === 'stock-transfer' ? 'Posting...' : 'Transfer Stock'}
              </button>
            </div>
          </form>
          {stockTransferMissingReason ? <p className="muted form-help">{stockTransferMissingReason}</p> : null}

          <table className="table subtable">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Item</th>
                <th>Unit</th>
                <th>Stock</th>
                <th>Sale</th>
                <th>Purchase</th>
                <th>VAT</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.sku}</td>
                  <td>{item.name}</td>
                  <td>{item.unit}</td>
                  <td>{formatAmount(stockBalances.get(item.id) ?? 0)}</td>
                  <td>{item.saleRate}</td>
                  <td>{item.purchaseRate}</td>
                  <td>{item.vatRate}%</td>
                  <td>
                    <span className={item.active ? 'badge badge-ok' : 'badge'}>{item.active ? 'ACTIVE' : 'INACTIVE'}</span>
                  </td>
                  <td>
                    <button
                      className="small-button"
                      disabled={actionBusy === `item-status-${item.id}`}
                      onClick={() => changeItemStatus(item.id, !item.active)}
                    >
                      {item.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Stock Valuation</th>
                <th>Item</th>
                <th>Unit</th>
                <th>Qty</th>
                <th>Purchase Rate</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {stockValuation.map((row) => (
                <tr key={row.itemId}>
                  <td>{row.sku}</td>
                  <td>{row.name}</td>
                  <td>{row.unit}</td>
                  <td>{formatAmount(row.quantity)}</td>
                  <td>{formatAmount(row.purchaseRate)}</td>
                  <td>{formatAmount(row.value)}</td>
                </tr>
              ))}
              <tr>
                <td>Total</td>
                <td>-</td>
                <td>-</td>
                <td>-</td>
                <td>-</td>
                <td>{formatAmount(stockValuationTotal)}</td>
              </tr>
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Warehouse Stock</th>
                <th>Warehouse</th>
                <th>Item</th>
                <th>Unit</th>
                <th>Qty</th>
              </tr>
            </thead>
            <tbody>
              {warehouseStock.map((row) => (
                <tr key={`${row.warehouseId}-${row.itemId}`}>
                  <td>{row.warehouseCode}</td>
                  <td>{row.warehouseName}</td>
                  <td>
                    {row.sku} - {row.itemName}
                  </td>
                  <td>{row.unit}</td>
                  <td>{formatAmount(row.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Warehouse Code</th>
                <th>Warehouse</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {warehouses.map((warehouse) => (
                <tr key={warehouse.id}>
                  <td>{warehouse.code}</td>
                  <td>{warehouse.name}</td>
                  <td>
                    <span className={warehouse.active ? 'badge badge-ok' : 'badge'}>
                      {warehouse.active ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </td>
                  <td>
                    <button
                      className="small-button"
                      disabled={actionBusy === `warehouse-status-${warehouse.id}`}
                      onClick={() => changeWarehouseStatus(warehouse.id, !warehouse.active)}
                    >
                      {warehouse.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="report-toolbar">
            <label>
              Stock Ledger Item
              <select
                value={stockLedgerFilter.itemId}
                onChange={(event) => setStockLedgerFilter({ ...stockLedgerFilter, itemId: event.target.value })}
              >
                <option value="">All items</option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.sku} - {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Warehouse
              <select
                value={stockLedgerFilter.warehouseId}
                onChange={(event) => setStockLedgerFilter({ ...stockLedgerFilter, warehouseId: event.target.value })}
              >
                <option value="">All warehouses</option>
                {warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code} - {warehouse.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <table className="table subtable">
            <thead>
              <tr>
                <th>Date</th>
                <th>Item</th>
                <th>Warehouse</th>
                <th>Type</th>
                <th>Qty</th>
                <th>Balance</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {stockMovements.slice(0, 12).map((movement) => (
                <tr key={movement.id}>
                  <td>{movement.dateAd.slice(0, 10)}</td>
                  <td>{movement.item.sku} - {movement.item.name}</td>
                  <td>{movement.warehouse.code}</td>
                  <td>{movement.type}</td>
                  <td>{formatAmount(movement.quantity)}</td>
                  <td>{formatAmount(movement.balance)}</td>
                  <td>{movement.reference ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {loading ? <p className="muted page-note">Loading latest platform data...</p> : null}
      </section>
    </main>
  );
}
