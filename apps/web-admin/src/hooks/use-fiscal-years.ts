'use client';

import { useQuery } from '@tanstack/react-query';
import { FiscalYear } from '../lib/api';
import { erpFetch } from '../services/api-client';

export function useFiscalYears(tenantId: string) {
  return useQuery({
    queryKey: ['fiscal-years', tenantId],
    enabled: Boolean(tenantId),
    queryFn: () => erpFetch<FiscalYear[]>(`/api/tenants/${encodeURIComponent(tenantId)}/fiscal-years`),
  });
}
