export interface LocalOperation {
  id: string;
  type: string;
  payload: unknown;
  createdAt: string;
  syncedAt?: string;
}

const memoryQueue: LocalOperation[] = [];

export async function insertOperation(operation: Omit<LocalOperation, 'id' | 'createdAt'>) {
  const record: LocalOperation = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ...operation,
  };
  memoryQueue.push(record);
  return record;
}

export async function listUnsyncedOperations() {
  return memoryQueue.filter((operation) => !operation.syncedAt);
}

export async function markSynced(ids: string[]) {
  const now = new Date().toISOString();
  for (const operation of memoryQueue) {
    if (ids.includes(operation.id)) operation.syncedAt = now;
  }
}
