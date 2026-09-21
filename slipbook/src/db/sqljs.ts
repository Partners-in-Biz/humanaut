import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js';
import { SCHEMA_SQL } from './schema';
import type { Db, RunResult } from './types';

export async function openSqlJsDb(): Promise<Db> {
  const SQL = await initSqlJs();
  const db: SqlJsDatabase = new SQL.Database();
  db.run(SCHEMA_SQL);

  return {
    async exec(sql: string) {
      db.run(sql);
    },
    async run(sql: string, params: unknown[] = []): Promise<RunResult> {
      db.run(sql, params as never[]);
      const row = db.exec('SELECT last_insert_rowid() AS id, changes() AS changes');
      const values = row[0]?.values[0] ?? [0, 0];
      return { lastInsertRowId: Number(values[0]), changes: Number(values[1]) };
    },
    async get<T>(sql: string, params: unknown[] = []) {
      const stmt = db.prepare(sql);
      if (params.length) stmt.bind(params as never);
      const has = stmt.step();
      const row = has ? (stmt.getAsObject() as T) : null;
      stmt.free();
      return row;
    },
    async all<T>(sql: string, params: unknown[] = []) {
      const stmt = db.prepare(sql);
      if (params.length) stmt.bind(params as never);
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
      stmt.free();
      return rows;
    },
  };
}
