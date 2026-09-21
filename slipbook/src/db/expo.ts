import * as SQLite from 'expo-sqlite';
import { SCHEMA_SQL } from './schema';
import type { Db, RunResult } from './types';

let cached: Db | null = null;

export async function openExpoDb(): Promise<Db> {
  if (cached) return cached;
  const sqlite = await SQLite.openDatabaseAsync('slipbook.db');
  await sqlite.execAsync('PRAGMA foreign_keys = ON;');
  await sqlite.execAsync(SCHEMA_SQL);

  const db: Db = {
    async exec(sql: string) {
      await sqlite.execAsync(sql);
    },
    async run(sql: string, params: unknown[] = []): Promise<RunResult> {
      const result = await sqlite.runAsync(sql, params as never[]);
      return { lastInsertRowId: result.lastInsertRowId, changes: result.changes };
    },
    async get<T>(sql: string, params: unknown[] = []) {
      const row = await sqlite.getFirstAsync<T>(sql, params as never[]);
      return row ?? null;
    },
    async all<T>(sql: string, params: unknown[] = []) {
      return sqlite.getAllAsync<T>(sql, params as never[]);
    },
  };
  cached = db;
  return db;
}

export function resetExpoDbCache(): void {
  cached = null;
}
