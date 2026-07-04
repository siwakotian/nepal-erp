import Database from '@tauri-apps/plugin-sql';

export interface LocalOperation {
  id: string;
  type: string;
  payload: unknown;
  createdAt: string;
  syncedAt?: string;
}

const memoryQueue: LocalOperation[] = [];
let dbPromise: Promise<Database> | null = null;

async function localDb() {
  dbPromise ??= Database.load('sqlite:nepal-erp-pos.db').then(async (db) => {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS sync_operations (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        synced_at TEXT
      )
    `);
    return db;
  });
  return dbPromise;
}

export async function insertOperation(operation: Omit<LocalOperation, 'id' | 'createdAt'>) {
  const record: LocalOperation = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ...operation,
  };
  try {
    const db = await localDb();
    await db.execute(
      'INSERT INTO sync_operations (id, type, payload, created_at, synced_at) VALUES ($1, $2, $3, $4, $5)',
      [record.id, record.type, JSON.stringify(record.payload), record.createdAt, record.syncedAt ?? null],
    );
    return record;
  } catch {
    // Browser dev fallback keeps the POS UI usable outside Tauri.
  }
  memoryQueue.push(record);
  return record;
}

export async function listUnsyncedOperations() {
  try {
    const db = await localDb();
    const rows = await db.select<
      Array<{ id: string; type: string; payload: string; created_at: string; synced_at: string | null }>
    >('SELECT id, type, payload, created_at, synced_at FROM sync_operations WHERE synced_at IS NULL ORDER BY created_at ASC');
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      payload: JSON.parse(row.payload) as unknown,
      createdAt: row.created_at,
      syncedAt: row.synced_at ?? undefined,
    }));
  } catch {
    // Browser dev fallback keeps the POS UI usable outside Tauri.
  }
  return memoryQueue.filter((operation) => !operation.syncedAt);
}

export async function markSynced(ids: string[]) {
  const now = new Date().toISOString();
  try {
    const db = await localDb();
    await Promise.all(ids.map((id) => db.execute('UPDATE sync_operations SET synced_at = $1 WHERE id = $2', [now, id])));
    return;
  } catch {
    // Browser dev fallback keeps the POS UI usable outside Tauri.
  }
  for (const operation of memoryQueue) {
    if (ids.includes(operation.id)) operation.syncedAt = now;
  }
}
