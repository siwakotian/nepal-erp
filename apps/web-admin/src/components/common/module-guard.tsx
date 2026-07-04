'use client';

import { Alert } from '@mantine/core';
import { useErpStore } from '../../stores/use-erp-store';
import { ErpModuleKey } from '../../types/erp';

export function ModuleGuard({ moduleKey, children }: { moduleKey: ErpModuleKey; children: React.ReactNode }) {
  const enabled = useErpStore((state) => state.enabledModules.includes(moduleKey));
  if (!enabled) return <Alert color="yellow">Module is disabled for this company.</Alert>;
  return <>{children}</>;
}
