import type { ApplyTournament, Entry, Invite, Player, Registration, Team } from "@/lib/apply/store";
import type { Seat, SeatKey } from "@/lib/matches/engine";
import type { OpenMatch } from "@/lib/matches/service";
import type * as s from "./schema";

/** Rows ⇄ the plain objects the pure services work on. */

export const toPlayer = (r: typeof s.players.$inferSelect): Player => ({
  id: r.id, phone: r.phone, name: r.name, rating: r.rating, side: r.side, claimedAt: r.claimedAt, createdAt: r.createdAt,
});
export const fromPlayer = (p: Player): typeof s.players.$inferInsert => ({
  id: p.id, phone: p.phone, name: p.name, rating: p.rating, side: p.side, claimedAt: p.claimedAt, createdAt: p.createdAt,
});

export const toApplyTournament = (r: typeof s.tournaments.$inferSelect): ApplyTournament => ({
  id: r.id, slug: r.slug, name: r.name, status: r.status, startsAt: r.startsAt, levelMin: r.levelMin, levelMax: r.levelMax,
  teamCap: r.teamCap, capacity: r.capacity, approvalMode: r.approvalMode, baseTeams: r.offlineTeams,
  playType: r.playType, rules: r.rules, closesAt: r.applicationsCloseAt, socialEntry: r.socialEntry,
});

export const toRegistration = (r: typeof s.registrations.$inferSelect): Registration => ({ ...r });
export const fromRegistration = (r: Registration): typeof s.registrations.$inferInsert => ({ ...r });

export const toEntry = (r: typeof s.entries.$inferSelect): Entry => ({
  id: r.id, registrationId: r.registrationId, tournamentId: r.tournamentId, playerId: r.playerId,
  status: r.status, decidedBy: r.decidedBy, decidedAt: r.decidedAt, createdAt: r.createdAt,
});
export const fromEntry = (e: Entry): typeof s.entries.$inferInsert => ({ ...e });

export const toTeam = (r: typeof s.teams.$inferSelect): Team => ({
  id: r.id, tournamentId: r.tournamentId, registrationId: r.registrationId ?? "", rightPlayerId: r.rightPlayerId,
  leftPlayerId: r.leftPlayerId, status: r.status, sideClash: r.sideClash, createdAt: r.createdAt,
});
export const fromTeam = (t: Team): typeof s.teams.$inferInsert => ({
  ...t, registrationId: t.registrationId || null, createdFrom: "registration",
});

export const toInvite = (r: typeof s.invites.$inferSelect): Invite => ({
  id: r.id, token: r.token, kind: "partner", tournamentId: r.tournamentId, createdBy: r.createdBy,
  registrationId: r.registrationId ?? "", expiresAt: r.expiresAt, usedAt: r.usedAt,
});
export const fromInvite = (i: Invite): typeof s.invites.$inferInsert => ({ ...i, registrationId: i.registrationId || null });

const reviveSeat = (j: s.SeatJson): Seat => (j.kind === "hold" ? { ...j, expiresAt: new Date(j.expiresAt) } : j);
const freezeSeat = (x: Seat): s.SeatJson => (x.kind === "hold" ? { ...x, expiresAt: x.expiresAt.toISOString() } : x);

export const toMatch = (r: typeof s.openMatches.$inferSelect): OpenMatch => ({
  id: r.id, code: r.code, createdBy: r.createdBy, venue: r.venue, court: r.court, note: r.note, status: r.status,
  example: r.example, createdAt: r.createdAt, startsAt: r.startsAt, levelMin: r.levelMin, levelMax: r.levelMax,
  seats: Object.fromEntries(Object.entries(r.seats).map(([k, v]) => [k, reviveSeat(v)])) as Record<SeatKey, Seat>,
});
export const fromMatch = (m: OpenMatch): typeof s.openMatches.$inferInsert => ({
  id: m.id, code: m.code, createdBy: m.createdBy, venue: m.venue, court: m.court, note: m.note, status: m.status,
  example: m.example ?? false, createdAt: m.createdAt, startsAt: m.startsAt, levelMin: m.levelMin, levelMax: m.levelMax,
  seats: Object.fromEntries(Object.entries(m.seats).map(([k, v]) => [k, freezeSeat(v)])) as Record<SeatKey, s.SeatJson>,
});
