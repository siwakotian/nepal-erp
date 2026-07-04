'use client';

import { useQuery } from '@tanstack/react-query';
import { LicensePlan, ModuleCatalogItem, Tenant } from '../../lib/api';
import { erpFetch } from '../../services/api-client';

export interface DeveloperDashboardData {
  tenants: Tenant[];
  modules: ModuleCatalogItem[];
  plans: LicensePlan[];
}

export function useDeveloperDashboard() {
  return useQuery({
    queryKey: ['developer-dashboard'],
    queryFn: async (): Promise<DeveloperDashboardData> => {
      const [tenants, modules, plans] = await Promise.all([
        erpFetch<Tenant[]>('/api/tenants'),
        erpFetch<ModuleCatalogItem[]>('/api/developer/modules'),
        erpFetch<LicensePlan[]>('/api/developer/licensing/plans'),
      ]);
      return { tenants, modules, plans };
    },
  });
}
