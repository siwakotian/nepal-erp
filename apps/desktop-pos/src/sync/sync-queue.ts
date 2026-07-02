import { insertOperation, listUnsyncedOperations, markSynced } from '../db/local-db';

export function enqueueOperation(operation: { type: string; payload: unknown }) {
  return insertOperation(operation);
}

export async function syncPendingOperations(apiUrl: string, token: string, tenantId: string, terminalId: string) {
  const operations = await listUnsyncedOperations();
  if (!operations.length) return { accepted: [], rejected: [] };

  const response = await fetch(`${apiUrl}/api/pos/sync`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ tenantId, terminalId, operations }),
  });

  if (!response.ok) throw new Error(`Sync failed: ${response.status}`);
  const result = (await response.json()) as { accepted: string[]; rejected: string[] };
  await markSynced(result.accepted);
  return result;
}
