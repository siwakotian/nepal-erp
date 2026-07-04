'use client';

import { Stack } from '@mantine/core';
import { ModuleGuard } from '../components/common/module-guard';
import { ErpShell } from '../components/layout/erp-shell';
import { AccountingDashboard } from '../features/accounting/accounting-dashboard';
import { DeveloperPanelDashboard } from '../features/developer-panel/developer-panel-dashboard';
import { PosScreen } from '../features/pos/pos-screen';

export default function Home() {
  return (
    <ErpShell>
      <Stack gap="xl">
        <DeveloperPanelDashboard />
        <ModuleGuard moduleKey="accounting">
          <AccountingDashboard />
        </ModuleGuard>
        <ModuleGuard moduleKey="pos">
          <PosScreen />
        </ModuleGuard>
      </Stack>
    </ErpShell>
  );
}
