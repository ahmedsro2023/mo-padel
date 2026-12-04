import path from "node:path";
import type { PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "./schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DB = PgDatabase<any, typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");
const g = globalThis as unknown as { __mpDb?: Promise<DB> };

/**
 * Supabase (or any Postgres) when DATABASE_URL is set.
 * Otherwise a local PGlite database in `.pglite/` — real Postgres in-process, migrated and
 * filled with demo data on first use, kept across restarts.
 */
export function getDb(): Promise<DB> {
  g.__mpDb ??= open().catch(e => { g.__mpDb = undefined; throw e; });
  return g.__mpDb;
}

async function open(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  let db: DB;
  if (url) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const postgres = (await import("postgres")).default;
    // Supabase's transaction pooler does not support prepared statements, and pipelined queries
    // (several on one connection at once) can hang there waiting for the client: one query at a time per connection.
    db = drizzle(postgres(url, { prepare: false, max: 5, max_pipeline: 1, idle_timeout: 20, connect_timeout: 10 }), { schema }) as unknown as DB;
  } else {
    if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL must be set in production");
    db = await openPglite(process.env.PGLITE_DIR ?? path.join(process.cwd(), ".pglite"));
  }
  if (!url || process.env.SEED_DEMO === "1") {
    const { seedDemoIfEmpty } = await import("./seed-demo");
    await seedDemoIfEmpty(db);
  }
  return db;
}

/** PGlite, migrated. `dataDir` undefined = in memory (tests). */
export async function openPglite(dataDir?: string): Promise<DB> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return db as unknown as DB;
}
