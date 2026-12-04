import { isAdmin } from "@/lib/auth/accounts";
import { currentPlayer } from "@/lib/auth/current";
import { attendance } from "@/lib/data/report";
import { findById } from "@/lib/data/tournaments";
import { getDb } from "@/lib/db/client";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // keep spreadsheet formulas out, quote everything
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Attendance list for the organizer, as a CSV that opens in Excel or Google Sheets. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await currentPlayer();
  const x = me ? await findById(id) : null;
  const db = await getDb();
  if (!me || !x || (x.organizerId !== me.id && !(await isAdmin(db, me.id)))) return new Response("Not found", { status: 404 });
  const rows = await attendance(db, x);
  const csv = [["Name", "Level", "Team", "Status", "Checked in"], ...rows.map(r => [r.name, r.level, r.team, r.status, r.came == null ? "" : r.came ? "yes" : "no"])]
    .map(r => r.map(cell).join(",")).join("\r\n");
  return new Response("﻿" + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="attendance-${x.slug}.csv"`,
      "cache-control": "no-store",
    },
  });
}
