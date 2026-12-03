import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";

export const dynamic = "force-dynamic";

/** Deployment check. Says which settings are present (never their values) and whether the database answers. */
export async function GET() {
  const env = {
    DATABASE_URL: !!process.env.DATABASE_URL,
    AUTH_SECRET: (process.env.AUTH_SECRET ?? "").length >= 32,
    SHOW_LOGIN_CODE: process.env.SHOW_LOGIN_CODE === "1",
  };
  let db: "ok" | "no_tables" | "cannot_connect" | "not_configured" = "not_configured";
  let hint = "";
  if (env.DATABASE_URL) {
    try {
      const d = await getDb();
      const r = await d.execute(sql`select to_regclass('public.tournaments') is not null as ready`);
      const rows = ("rows" in r ? r.rows : r) as { ready: boolean }[];
      db = rows[0]?.ready ? "ok" : "no_tables";
      if (db === "no_tables") hint = "Run the migrations: pnpm db:migrate";
    } catch (e) {
      db = "cannot_connect";
      const msg = e instanceof Error ? e.message : String(e);
      // only the kind of failure, no hostnames or credentials
      hint = /password|auth/i.test(msg) ? "Wrong database password in DATABASE_URL"
        : /ENOTFOUND|getaddrinfo/i.test(msg) ? "Database host not found: check the DATABASE_URL host"
        : /ENETUNREACH|EHOSTUNREACH|timeout|ETIMEDOUT/i.test(msg) ? "Cannot reach the database: use the Transaction pooler URL (port 6543)"
        : /does not exist/i.test(msg) ? "Database or user does not exist: copy the URL again from Supabase"
        : "Connection failed";
    }
  }
  const ok = db === "ok" && env.AUTH_SECRET;
  return NextResponse.json({ ok, db, env, hint: hint || undefined }, { status: ok ? 200 : 503 });
}
