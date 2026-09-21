import { openExpoDb } from './expo';
import type { Db } from './types';

export async function openDb(): Promise<Db> {
  return openExpoDb();
}
