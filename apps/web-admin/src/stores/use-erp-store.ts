'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CalendarMode, CompanyContext, ErpModuleKey } from '../types/erp';

export interface AuthState {
  token: string;
  refreshToken: string;
  email: string;
  tenantId?: string;
  isSuperadmin: boolean;
  permissions: string[];
  expiresAt?: number;
}

interface UiPreferences {
  colorScheme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  shortcutHelpOpen: boolean;
  commandPaletteOpen: boolean;
  activeWorkflow: string;
}

interface ErpState {
  auth: AuthState | null;
  company: CompanyContext;
  selectedTenantId: string;
  enabledModules: ErpModuleKey[];
  ui: UiPreferences;
  shortcuts: Record<string, string>;
  setAuth: (auth: AuthState | null) => void;
  logout: () => void;
  setSelectedTenantId: (tenantId: string) => void;
  setCompany: (company: Partial<CompanyContext>) => void;
  setEnabledModules: (modules: ErpModuleKey[]) => void;
  setCalendarMode: (mode: CalendarMode) => void;
  toggleColorScheme: () => void;
  setShortcutHelpOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setActiveWorkflow: (workflow: string) => void;
}

const defaultCompany: CompanyContext = {
  tenantId: '',
  companyName: 'Demo Trading Pvt. Ltd.',
  branchId: '',
  branchName: 'Main Branch',
  fiscalYearId: 'fy-2083-84',
  fiscalYearLabel: '2083/84',
  calendarMode: 'BOTH',
};

export function isAuthExpired(auth: AuthState | null) {
  return Boolean(auth?.expiresAt && auth.expiresAt <= Date.now() + 30_000);
}

export const useErpStore = create<ErpState>()(
  persist(
    (set) => ({
      auth: null,
      company: defaultCompany,
      selectedTenantId: '',
      enabledModules: ['developer-panel', 'tenants', 'accounting', 'inventory', 'pos', 'reports'],
      ui: {
        colorScheme: 'light',
        sidebarCollapsed: false,
        shortcutHelpOpen: false,
        commandPaletteOpen: false,
        activeWorkflow: 'developer-panel',
      },
      shortcuts: {
        salesInvoice: 'alt+s',
        purchaseInvoice: 'alt+p',
        receipt: 'alt+r',
        paymentVoucher: 'alt+v',
        journalVoucher: 'alt+j',
        changeDate: 'f2',
        contra: 'f4',
        payment: 'f5',
        receiptLegacy: 'f6',
        journal: 'f7',
        sales: 'f8',
        purchase: 'f9',
        save: 'ctrl+enter',
        search: 'ctrl+f',
        commandPalette: 'ctrl+k',
        cancel: 'esc',
      },
      setAuth: (auth) => set({ auth }),
      logout: () => set({ auth: null }),
      setSelectedTenantId: (selectedTenantId) => set({ selectedTenantId }),
      setCompany: (company) => set((state) => ({ company: { ...state.company, ...company } })),
      setEnabledModules: (enabledModules) => set({ enabledModules }),
      setCalendarMode: (calendarMode) => set((state) => ({ company: { ...state.company, calendarMode } })),
      toggleColorScheme: () =>
        set((state) => ({
          ui: { ...state.ui, colorScheme: state.ui.colorScheme === 'dark' ? 'light' : 'dark' },
        })),
      setShortcutHelpOpen: (shortcutHelpOpen) => set((state) => ({ ui: { ...state.ui, shortcutHelpOpen } })),
      setCommandPaletteOpen: (commandPaletteOpen) => set((state) => ({ ui: { ...state.ui, commandPaletteOpen } })),
      setActiveWorkflow: (activeWorkflow) => set((state) => ({ ui: { ...state.ui, activeWorkflow } })),
    }),
    { name: 'nepal-erp-ui' },
  ),
);
