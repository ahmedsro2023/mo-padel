// Tests a Supabase database password (or a full link) taken from the clipboard, without printing it.
//
//   1. Copy ONLY the database password (or a full postgres link).
//   2. node scripts/check-db.mjs
//
// With just a password, the link is built for the project below (override with --project / --host).
// If it connects: the full link goes to .env.local AND back on the clipboard, ready to paste into
// Vercel's DATABASE_URL.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const PROJECT = arg("project", "mxvlfsfbbkvwdiivvczr");
const HOST = arg("host", "aws-0-ap-southeast-1.pooler.supabase.com");

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
let clip = "";
try {
  clip = execSync("powershell -NoProfile -Command Get-Clipboard", { encoding: "utf8" }).trim();
} catch {
  console.log("Could not read the clipboard. Copy the password and try again.");
  process.exit(1);
}
if (!clip) { console.log("The clipboard is empty. Copy the database password and run again."); process.exit(1); }

const isLink = /^postgres(ql)?:\/\//.test(clip);
const url = isLink ? clip : `postgresql://postgres.${PROJECT}:${encodeURIComponent(clip)}@${HOST}:6543/postgres`;
console.log(isLink
  ? "Testing the link on the clipboard (not printed)…"
  : `Testing the password on the clipboard (${clip.length} characters, not printed) for project ${PROJECT}…`);
if (/YOUR-(DATABASE-)?PASSWORD/i.test(url)) { console.log("\nThe link still has [YOUR-DATABASE-PASSWORD] in it."); process.exit(1); }

const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 15 });
try {
  const [r] = await sql`select to_regclass('public.tournaments') is not null as tables, (select count(*)::int from information_schema.tables where table_schema = 'public') as n`;
  console.log(`\nCONNECTED. Tables ready: ${r.tables ? "yes" : "no"} (${r.n} tables)`);

  const envPath = path.join(root, ".env.local");
  const lines = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8").split(/\r?\n/) : [];
  const i = lines.findIndex(l => l.startsWith("DATABASE_URL="));
  if (i >= 0) lines[i] = `DATABASE_URL=${url}`; else lines.push(`DATABASE_URL=${url}`);
  fs.writeFileSync(envPath, lines.join("\n"));

  // pass the link on stdin so it never appears in a command line
  execSync("powershell -NoProfile -Command \"$input | Set-Clipboard\"", { input: url });
  console.log("Saved to .env.local, and the full working link is now on your clipboard.");
  console.log("Next: Vercel → Settings → Environment Variables → DATABASE_URL → Edit → paste → Save → Redeploy.");
} catch (e) {
  const msg = String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "<link>");
  console.log(`\nFAILED (${e?.code ?? "error"}): ${msg}`);
  if (e?.code === "28P01") {
    console.log("Supabase rejected this password. Reset it in Supabase (Database → Settings → Reset password),");
    console.log("copy the NEW password, wait one minute, and run this again.");
  }
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 2 });
}
