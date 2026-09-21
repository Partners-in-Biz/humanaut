import { openPersistedSqlJsDb } from './sqljs-web';
import type { Db } from './types';

export async function openDb(): Promise<Db> {
  return openPersistedSqlJsDb();
}
