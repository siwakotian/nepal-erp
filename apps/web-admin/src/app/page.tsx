'use client';

import { Stack } from '@mantine/core';
import { ModuleGuard } from '../components/common/module-guard';
import { ErpShell } from '../components/layout/erp-shell';
import { AccountingDashboard } from '../features/accounting/accounting-dashboard';
import { LoginScreen } from '../features/auth/login-screen';
import { DeveloperPanelDashboard } from '../features/developer-panel/developer-panel-dashboard';
import { InventoryDashboard } from '../features/inventory/inventory-dashboard';
import { PosScreen } from '../features/pos/pos-screen';
import { isAuthExpired, useErpStore } from '../stores/use-erp-store';

export default function Home() {
  const auth = useErpStore((state) => state.auth);
  if (!auth || isAuthExpired(auth)) return <LoginScreen />;

  return (
    <ErpShell>
      <Stack gap="xl">
        <DeveloperPanelDashboard />
        <ModuleGuard moduleKey="accounting">
          <AccountingDashboard />
        </ModuleGuard>
        <ModuleGuard moduleKey="inventory">
          <InventoryDashboard />
        </ModuleGuard>
        <ModuleGuard moduleKey="pos">
          <PosScreen />
        </ModuleGuard>
      </Stack>
    </ErpShell>
  );
}
