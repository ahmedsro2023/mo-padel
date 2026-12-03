// Tests a Postgres link taken from the clipboard, without printing it.
// Usage: copy the DATABASE_URL, then run:  node scripts/check-db.mjs
// If it connects, it is saved to .env.local (DATABASE_URL line) for local commands like `pnpm db:migrate`.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
let url = "";
try {
  url = execSync("powershell -NoProfile -Command Get-Clipboard", { encoding: "utf8" }).trim();
} catch {
  console.log("Could not read the clipboard. Copy the link and try again.");
  process.exit(1);
}

const shape = {
  looksLikeLink: /^postgres(ql)?:\/\//.test(url),
  project: (url.match(/\/\/postgres\.([a-z0-9]+):/i) ?? [])[1] ?? null,
  region: (url.match(/@aws-\d+-([a-z0-9-]+)\.pooler/i) ?? [])[1] ?? null,
  port: (url.match(/:(\d{4,5})\//) ?? [])[1] ?? null,
  passwordLength: (() => { try { return decodeURIComponent(new URL(url).password).length; } catch { return null; } })(),
  placeholderLeft: /YOUR-(DATABASE-)?PASSWORD/i.test(url),
};
console.log("Link on the clipboard:", shape);
if (!shape.looksLikeLink) { console.log("\nThat is not a postgres link. Copy the DATABASE_URL value and run again."); process.exit(1); }
if (shape.placeholderLeft) { console.log("\nThe link still has [YOUR-DATABASE-PASSWORD] in it. Put the real password there."); process.exit(1); }

const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 15 });
try {
  const [r] = await sql`select to_regclass('public.tournaments') is not null as tables, (select count(*)::int from information_schema.tables where table_schema = 'public') as n`;
  console.log(`\nCONNECTED. Tables ready: ${r.tables ? "yes" : "no"} (${r.n} tables in public)`);
  const envPath = path.join(root, ".env.local");
  const lines = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8").split(/\r?\n/) : [];
  const i = lines.findIndex(l => l.startsWith("DATABASE_URL="));
  if (i >= 0) lines[i] = `DATABASE_URL=${url}`; else lines.push(`DATABASE_URL=${url}`);
  fs.writeFileSync(envPath, lines.join("\n"));
  console.log("Saved to .env.local. If Vercel still fails, paste this same link into Vercel's DATABASE_URL and redeploy.");
} catch (e) {
  const msg = String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "<link>");
  console.log(`\nFAILED (${e?.code ?? "error"}): ${msg}`);
  if (e?.code === "28P01") console.log("The password is wrong for this project. Reset it in this project's Database settings, wait a minute, update the link, try again.");
} finally {
  await sql.end({ timeout: 2 });
}
