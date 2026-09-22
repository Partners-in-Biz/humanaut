import initSqlJs from 'sql.js/dist/sql-asm.js';
import type { Database as SqlJsDatabase } from 'sql.js';
import { SCHEMA_SQL } from './schema';
import type { Db, RunResult } from './types';

const STORAGE_KEY = 'slipbook.sqljs.v1';

function persist(db: SqlJsDatabase) {
  const storage = globalThis.localStorage;
  if (!storage) return;
  try {
    const bytes = db.export();
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    storage.setItem(STORAGE_KEY, btoa(binary));
  } catch {
    throw new Error('Could not store this on the phone. Free some space and try again.');
  }
}

function load(): Uint8Array | null {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const binary = atob(raw);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export async function openPersistedSqlJsDb(): Promise<Db> {
  const SQL = await initSqlJs();
  const saved = load();
  const sqlite: SqlJsDatabase = saved ? new SQL.Database(saved) : new SQL.Database();
  sqlite.run(SCHEMA_SQL);

  const wrap = (fn: () => unknown) => {
    const result = fn();
    persist(sqlite);
    return result;
  };

  return {
    async exec(sql: string) {
      wrap(() => sqlite.run(sql));
    },
    async run(sql: string, params: unknown[] = []): Promise<RunResult> {
      wrap(() => sqlite.run(sql, params as never[]));
      const row = sqlite.exec('SELECT last_insert_rowid() AS id, changes() AS changes');
      const values = row[0]?.values[0] ?? [0, 0];
      return { lastInsertRowId: Number(values[0]), changes: Number(values[1]) };
    },
    async get<T>(sql: string, params: unknown[] = []) {
      const stmt = sqlite.prepare(sql);
      if (params.length) stmt.bind(params as never);
      const has = stmt.step();
      const row = has ? (stmt.getAsObject() as T) : null;
      stmt.free();
      return row;
    },
    async all<T>(sql: string, params: unknown[] = []) {
      const stmt = sqlite.prepare(sql);
      if (params.length) stmt.bind(params as never);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      stmt.free();
      return rows;
    },
  };
}
