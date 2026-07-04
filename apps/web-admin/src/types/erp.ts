export type CalendarMode = 'AD' | 'BS' | 'BOTH';

export type ErpModuleKey =
  | 'developer-panel'
  | 'tenants'
  | 'users'
  | 'roles-permissions'
  | 'accounting'
  | 'inventory'
  | 'pos'
  | 'hrms'
  | 'payroll'
  | 'crm'
  | 'reports'
  | 'school'
  | 'hospital'
  | 'restaurant'
  | 'retail'
  | 'construction'
  | 'legal';

export interface FiscalYearOption {
  id: string;
  label: string;
  startAd: string;
  endAd: string;
}

export interface CompanyContext {
  tenantId: string;
  companyName: string;
  branchId: string;
  branchName: string;
  fiscalYearId: string;
  fiscalYearLabel: string;
  calendarMode: CalendarMode;
}

export interface CommandPaletteItem {
  id: string;
  label: string;
  shortcut?: string;
  module: ErpModuleKey;
}
