import { createClient, Client } from '@libsql/client';
import path from 'path';
import fs from 'fs';

let client: Client | null = null;

export function getDb(): Client {
  if (!client) {
    const dbPath = path.join(process.cwd(), 'prisma', 'dev.db');

    // db push (and other Prisma commands) resolve paths relative to
    // wherever the command was run from, same as process.cwd() here. If
    // the dev server was started from a different directory than the
    // project root, this silently points at a nonexistent or empty file
    // instead of throwing a clear "wrong path" error — which surfaces
    // downstream as confusing empty-response / JSON-parse failures.
    if (!fs.existsSync(dbPath)) {
      console.error(
        `[db] dev.db not found at expected path: ${dbPath}\n` +
        `[db] process.cwd() = ${process.cwd()}\n` +
        `[db] Make sure 'npm run dev' (and 'npx prisma db push') are both run from the project root.`
      );
    }

    client = createClient({ url: `file:${dbPath}` });
  }
  return client;
}

export interface DbRow { [key: string]: unknown }

export async function query<T = DbRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  const db = getDb();
  const result = await db.execute({ sql, args: params as (string | number | null)[] });
  return result.rows as T[];
}

export async function run(sql: string, params: unknown[] = []): Promise<{ lastInsertRowid: bigint | number; rowsAffected: number }> {
  const db = getDb();
  const result = await db.execute({ sql, args: params as (string | number | null)[] });
  return { lastInsertRowid: result.lastInsertRowid ?? 0, rowsAffected: result.rowsAffected };
}

export async function get<T = DbRow>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  const rows = await query<T>(sql, params);
  return rows[0];
}
