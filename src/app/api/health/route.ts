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
  let detail: { code?: string; message: string } | undefined;
  if (env.DATABASE_URL) {
    try {
      const d = await getDb();
      const r = await d.execute(sql`select to_regclass('public.tournaments') is not null as ready`);
      const rows = ("rows" in r ? r.rows : r) as { ready: boolean }[];
      db = rows[0]?.ready ? "ok" : "no_tables";
      if (db === "no_tables") hint = "Run the migrations: pnpm db:migrate";
    } catch (e) {
      db = "cannot_connect";
      const err = e as { message?: string; code?: string; cause?: { message?: string; code?: string } };
      const msg = `${err.message ?? e} ${err.cause?.message ?? ""}`;
      hint = /password authentication|SASL|auth/i.test(msg) ? "Wrong database password in DATABASE_URL"
        : /Tenant or user not found/i.test(msg) ? "Wrong project in DATABASE_URL: copy the pooler URL again from this project's Connect button"
        : /Invalid URL|URI|malformed/i.test(msg) ? "DATABASE_URL is not a valid link: remove spaces/quotes, and avoid @ # / : % ? in the password"
        : /ENOTFOUND|getaddrinfo/i.test(msg) ? "Database host not found: check the DATABASE_URL host"
        : /ENETUNREACH|EHOSTUNREACH|timeout|ETIMEDOUT|CONNECT_TIMEOUT/i.test(msg) ? "Cannot reach the database: use the Transaction pooler URL (port 6543)"
        : /does not exist/i.test(msg) ? "Database or user does not exist: copy the URL again from Supabase"
        : "Connection failed";
      // the error kind for debugging, with any connection string, host or quoted name removed
      detail = {
        code: err.code ?? err.cause?.code,
        message: msg.replace(/postgres(ql)?:\/\/\S+/gi, "<url>").replace(/"[^"]*"/g, "<name>")
          .replace(/[a-z0-9-]+\.(supabase\.(com|co)|pooler\.\S+)/gi, "<host>").trim().slice(0, 160),
      };
    }
  }
  const ok = db === "ok" && env.AUTH_SECRET;
  const url = process.env.DATABASE_URL ?? "";
  // shape of the link only (no values): catches pasted quotes, spaces and placeholder passwords
  const urlShape = url ? {
    startsWithPostgres: /^postgres(ql)?:\/\//.test(url),
    hasSpacesOrQuotes: /[\s"'`]/.test(url),
    stillHasPlaceholder: /\[?YOUR-(DATABASE-)?PASSWORD\]?/i.test(url),
    port: (url.match(/:(\d{4,5})\//) ?? [])[1] ?? null,
    // not secret: the project ref is also in the dashboard URL (supabase.com/dashboard/project/<ref>)
    project: (url.match(/\/\/postgres\.([a-z0-9]+):/i) ?? [])[1] ?? null,
    region: (url.match(/@aws-\d+-([a-z0-9-]+)\.pooler/i) ?? [])[1] ?? null,
    // aws-0 / aws-1: must match the host in the project's Connect dialog
    poolerHost: (url.match(/@(aws-\d+)-[a-z0-9-]+\.pooler/i) ?? [])[1] ?? null,
    passwordLength: (() => { try { return decodeURIComponent(new URL(url).password).length; } catch { return null; } })(),
    deployedCommit: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || null,
  } : undefined;
  return NextResponse.json({ ok, db, env, urlShape, hint: hint || undefined, detail }, { status: ok ? 200 : 503 });
}
