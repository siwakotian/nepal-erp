'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PosTerminal } from '../../lib/api';
import { erpFetch } from '../../services/api-client';

export interface PosSyncResult {
  accepted: string[];
  rejected: string[];
  serverTime: string;
}

function tenantQuery(tenantId: string) {
  return `tenantId=${encodeURIComponent(tenantId)}`;
}

export function usePosDashboard(tenantId: string) {
  return useQuery({
    queryKey: ['pos-dashboard', tenantId],
    enabled: Boolean(tenantId),
    queryFn: () => erpFetch<PosTerminal[]>(`/api/pos/terminals?${tenantQuery(tenantId)}`),
  });
}

export function useRegisterPosTerminal(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (terminalId: string) =>
      erpFetch<PosSyncResult>('/api/pos/sync', {
        method: 'POST',
        body: JSON.stringify({ tenantId, terminalId, operations: [] }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pos-dashboard', tenantId] }),
  });
}

export function useSetPosTerminalStatus(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      erpFetch<PosTerminal>(`/api/pos/terminals/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`, {
        method: 'PATCH',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pos-dashboard', tenantId] }),
  });
}
