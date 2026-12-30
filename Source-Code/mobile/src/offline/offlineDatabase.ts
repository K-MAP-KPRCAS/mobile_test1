import * as SQLite from 'expo-sqlite';

import { supabase } from '@/api/supabase';
import { useSyncStore } from '@/store/syncStore';

export type OfflineOperation =
  | 'create_breakdown'
  | 'update_breakdown'
  | 'create_schedule'
  | 'update_schedule'
  | 'create_service';

interface PendingMutation {
  id: number;
  operation: OfflineOperation;
  entity_id: string | null;
  payload: string;
  base_updated_at: string | null;
  local_created_at: string;
  status: 'pending' | 'conflict';
  conflict_reason: string | null;
  retry_count: number;
}

let database: SQLite.SQLiteDatabase | null = null;
let syncRunning = false;

async function getDatabase() {
  if (!database) {
    database = await SQLite.openDatabaseAsync('transitpulse-offline.db');
    await database.execAsync(`
      PRAGMA journal_mode = WAL;
      create table if not exists cached_machines (
        id text primary key,
        workshop_id text,
        payload text not null,
        cached_at text not null
      );
      create table if not exists pending_mutations (
        id integer primary key autoincrement,
        operation text not null,
        entity_id text,
        payload text not null,
        base_updated_at text,
        local_created_at text not null,
        status text not null default 'pending',
        conflict_reason text,
        retry_count integer not null default 0
      );
      create index if not exists idx_pending_status
        on pending_mutations(status, id);
    `);
  }
  return database;
}

export async function initializeOfflineDatabase() {
  await getDatabase();
  await refreshPendingCount();
}

export async function cacheMachines(workshopId: string | null, machines: Record<string, unknown>[]) {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('delete from cached_machines');
    for (const machine of machines) {
      await db.runAsync(
        'insert or replace into cached_machines (id, workshop_id, payload, cached_at) values (?, ?, ?, ?)',
        String(machine.id),
        workshopId ?? '',
        JSON.stringify(machine),
        new Date().toISOString(),
      );
    }
  });
}

export async function getCachedMachines() {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ payload: string }>(
    'select payload from cached_machines order by payload',
  );
  return rows.map((row) => JSON.parse(row.payload) as Record<string, unknown>);
}

export async function queueOfflineMutation({
  operation,
  entityId = null,
  payload,
  baseUpdatedAt = null,
}: {
  operation: OfflineOperation;
  entityId?: string | null;
  payload: Record<string, unknown>;
  baseUpdatedAt?: string | null;
}) {
  const db = await getDatabase();
  await db.runAsync(
    `insert into pending_mutations
      (operation, entity_id, payload, base_updated_at, local_created_at, status, conflict_reason, retry_count)
     values (?, ?, ?, ?, ?, 'pending', null, 0)`,
    operation,
    entityId,
    JSON.stringify(payload),
    baseUpdatedAt,
    new Date().toISOString(),
  );
  await refreshPendingCount();
}

export async function getPendingMutations() {
  const db = await getDatabase();
  return db.getAllAsync<PendingMutation>(
    'select * from pending_mutations where status != ? order by id',
    'resolved',
  );
}

export async function refreshPendingCount() {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    "select count(*) as count from pending_mutations where status = 'pending'",
  );
  useSyncStore.getState().setPendingCount(row?.count ?? 0);
  const conflictRow = await db.getFirstAsync<{ count: number }>(
    "select count(*) as count from pending_mutations where status = 'conflict'",
  );
  useSyncStore.getState().setConflictCount(conflictRow?.count ?? 0);
}

async function getServerUpdatedAt(table: string, entityId: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from(table)
    .select('updated_at')
    .eq('id', entityId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.updated_at ?? null;
}

async function applyMutation(mutation: PendingMutation) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const payload = JSON.parse(mutation.payload) as Record<string, unknown>;

  if (mutation.entity_id && mutation.base_updated_at) {
    const table =
      mutation.operation.includes('breakdown')
        ? 'breakdowns'
        : 'maintenance_schedules';
    const serverUpdatedAt = await getServerUpdatedAt(table, mutation.entity_id);
    if (serverUpdatedAt && serverUpdatedAt !== mutation.base_updated_at) {
      throw new ConflictError(
        `This record changed on the server before the offline update could sync.`,
      );
    }
  }

  if (mutation.operation === 'create_breakdown') {
    const { error } = await supabase.from('breakdowns').insert(payload);
    if (error) throw new Error(error.message);
  } else if (mutation.operation === 'update_breakdown') {
    if (!mutation.entity_id) throw new Error('Missing breakdown ID.');
    const { error } = await supabase.from('breakdowns').update(payload).eq('id', mutation.entity_id);
    if (error) throw new Error(error.message);
  } else if (mutation.operation === 'create_schedule') {
    const { error } = await supabase.from('maintenance_schedules').insert(payload);
    if (error) throw new Error(error.message);
  } else if (mutation.operation === 'update_schedule') {
    if (!mutation.entity_id) throw new Error('Missing schedule ID.');
    const { error } = await supabase
      .from('maintenance_schedules')
      .update(payload)
      .eq('id', mutation.entity_id);
    if (error) throw new Error(error.message);
  } else if (mutation.operation === 'create_service') {
    const { error } = await supabase.from('service_records').insert(payload);
    if (error) throw new Error(error.message);
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export async function synchronizePendingMutations() {
  if (syncRunning) return;
  if (!useSyncStore.getState().isOnline) return;
  if (!supabase) return;

  syncRunning = true;
  useSyncStore.getState().setSyncing(true);
  const db = await getDatabase();

  try {
    const pending = await db.getAllAsync<PendingMutation>(
      "select * from pending_mutations where status = 'pending' order by id",
    );

    for (const mutation of pending) {
      try {
        await applyMutation(mutation);
        await db.runAsync('delete from pending_mutations where id = ?', mutation.id);
      } catch (error) {
        if (error instanceof ConflictError) {
          await db.runAsync(
            `update pending_mutations
             set status = 'conflict', conflict_reason = ?, retry_count = retry_count + 1
             where id = ?`,
            error.message,
            mutation.id,
          );
        } else {
          await db.runAsync(
            'update pending_mutations set retry_count = retry_count + 1 where id = ?',
            mutation.id,
          );
        }
      }
    }
    await refreshPendingCount();
    useSyncStore.getState().setLastSyncedAt(new Date().toISOString());
  } finally {
    syncRunning = false;
    useSyncStore.getState().setSyncing(false);
  }
}
