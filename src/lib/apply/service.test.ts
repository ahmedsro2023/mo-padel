import { beforeEach, describe, expect, it } from "vitest";
import { acceptInvite, apply, decide, invitePartner, myStatus, upsertProfile, withdraw } from "./service";
import { applicationWarnings } from "./rules";
import { createStore, type ApplyTournament, type Store } from "./store";

const T: ApplyTournament = {
  id: "t1", slug: "cup", name: "Cup", status: "open", startsAt: new Date("2026-12-10T17:00:00Z"),
  levelMin: 3.0, levelMax: 3.9, teamCap: 7.3, capacity: 2, approvalMode: "auto", baseTeams: 0,
  playType: "competition", rules: null,
};

let s: Store;
let seq = 0;
const now = new Date("2026-12-02T10:00:00Z");

beforeEach(() => {
  seq = 0;
  s = createStore({ tournaments: [{ ...T }], now: () => now, id: () => `id${++seq}` });
});

const player = (phone: string, name: string, rating: number, side: "right" | "left" | "both" = "right") =>
  upsertProfile(s, phone, { name, rating, side });

describe("applicationWarnings", () => {
  const me = { id: "a", rating: 3.4, side: "right" as const };
  it("is empty for a fine team", () => {
    expect(applicationWarnings(me, { id: "b", rating: 3.6, side: "left" }, T)).toEqual([]);
  });
  it("flags range, cap and side problems", () => {
    expect(applicationWarnings({ ...me, rating: 2.6 }, { id: "b", rating: 4.9, side: "right" }, T))
      .toEqual(["out_of_range", "partner_out_of_range", "over_cap", "side_clash"]);
  });
});

describe("apply", () => {
  it("solo: auto-approves an in-range player into the pool", () => {
    const me = player("+201000000001", "A", 3.4);
    const r = apply(s, me.id, { tournamentId: "t1", mode: "solo" });
    expect(r.ok).toBe(true);
    expect(myStatus(s, me.id, "t1")).toMatchObject({ entryStatus: "approved", mode: "solo", team: null });
  });

  it("solo: keeps an out-of-range player pending and warns", () => {
    const me = player("+201000000001", "A", 2.5);
    const r = apply(s, me.id, { tournamentId: "t1", mode: "solo" });
    expect(r).toMatchObject({ ok: true, warnings: ["out_of_range"] });
    expect(myStatus(s, me.id, "t1")?.entryStatus).toBe("pending");
  });

  it("refuses a second active application", () => {
    const me = player("+201000000001", "A", 3.4);
    apply(s, me.id, { tournamentId: "t1", mode: "solo" });
    expect(apply(s, me.id, { tournamentId: "t1", mode: "solo" })).toEqual({ ok: false, error: "already_applied" });
  });

  it("refuses when the tournament is not open", () => {
    s.tournaments.get("t1")!.status = "running";
    const me = player("+201000000001", "A", 3.4);
    expect(apply(s, me.id, { tournamentId: "t1", mode: "solo" })).toEqual({ ok: false, error: "not_open" });
  });

  it("phone: forms a confirmed team with a new shadow partner on the right sides", () => {
    const me = player("+201000000001", "A", 3.4, "left");
    const r = apply(s, me.id, {
      tournamentId: "t1", mode: "phone", partnerPhone: "+201000000002", partner: { name: "B", rating: 3.5, side: "right" },
    });
    expect(r.ok).toBe(true);
    const partner = [...s.players.values()].find(p => p.phone === "+201000000002")!;
    expect(partner.claimedAt).toBeNull();
    const st = myStatus(s, me.id, "t1")!;
    expect(st.team).toMatchObject({ status: "in" });
    expect(st.partner).toMatchObject({ name: "B", entryStatus: "approved" });
    const team = [...s.teams.values()][0]!;
    expect(team).toMatchObject({ rightPlayerId: partner.id, leftPlayerId: me.id, sideClash: false });
  });

  it("phone: needs the partner's profile when they have no account", () => {
    const me = player("+201000000001", "A", 3.4);
    expect(apply(s, me.id, { tournamentId: "t1", mode: "phone", partnerPhone: "+201000000002" }))
      .toEqual({ ok: false, error: "partner_profile_required" });
  });

  it("phone: refuses my own number and a partner who already applied", () => {
    const me = player("+201000000001", "A", 3.4);
    expect(apply(s, me.id, { tournamentId: "t1", mode: "phone", partnerPhone: "+201000000001" }))
      .toEqual({ ok: false, error: "partner_is_self" });
    const b = player("+201000000002", "B", 3.4);
    apply(s, b.id, { tournamentId: "t1", mode: "solo" });
    expect(apply(s, me.id, { tournamentId: "t1", mode: "phone", partnerPhone: "+201000000002" }))
      .toEqual({ ok: false, error: "partner_already_applied" });
  });

  it("holds an over-cap team for the organizer even in auto mode", () => {
    const me = player("+201000000001", "A", 3.9);
    player("+201000000002", "B", 3.8, "left");
    apply(s, me.id, { tournamentId: "t1", mode: "phone", partnerPhone: "+201000000002" });
    const st = myStatus(s, me.id, "t1")!;
    expect(st.entryStatus).toBe("pending");
    expect(st.warnings).toContain("over_cap");
    expect(st.team).toBeNull();
  });

  it("puts teams past capacity on the waitlist", () => {
    s.tournaments.get("t1")!.baseTeams = 2;
    const me = player("+201000000001", "A", 3.4);
    player("+201000000002", "B", 3.4, "left");
    apply(s, me.id, { tournamentId: "t1", mode: "phone", partnerPhone: "+201000000002" });
    expect(myStatus(s, me.id, "t1")?.team?.status).toBe("waitlist");
  });

  it("writes an activity row for every application", () => {
    const me = player("+201000000001", "A", 3.4);
    apply(s, me.id, { tournamentId: "t1", mode: "solo" });
    expect(s.activity.map(a => a.action)).toContain("application.created");
  });
});

describe("partner invite", () => {
  it("lets the partner join by link and forms the team", () => {
    const me = player("+201000000001", "A", 3.4);
    const r = apply(s, me.id, { tournamentId: "t1", mode: "invite" });
    if (!r.ok || !r.inviteToken) throw new Error("expected an invite token");
    expect(myStatus(s, me.id, "t1")?.partner).toBeNull();

    const b = player("+201000000002", "B", 3.3, "left");
    expect(acceptInvite(s, b.id, r.inviteToken)).toMatchObject({ ok: true, tournamentId: "t1" });
    expect(myStatus(s, me.id, "t1")).toMatchObject({ partner: { name: "B" }, team: { status: "in" } });
    expect(myStatus(s, b.id, "t1")).toMatchObject({ partner: { name: "A" }, inviteToken: null });
  });

  it("refuses reuse, self-acceptance and expired links", () => {
    const me = player("+201000000001", "A", 3.4);
    const r = apply(s, me.id, { tournamentId: "t1", mode: "invite" });
    if (!r.ok || !r.inviteToken) throw new Error();
    expect(acceptInvite(s, me.id, r.inviteToken)).toEqual({ ok: false, error: "self" });
    const b = player("+201000000002", "B", 3.3);
    acceptInvite(s, b.id, r.inviteToken);
    const c = player("+201000000003", "C", 3.3);
    expect(acceptInvite(s, c.id, r.inviteToken)).toEqual({ ok: false, error: "used" });
    expect(acceptInvite(s, c.id, "nope")).toEqual({ ok: false, error: "invalid" });

    const me2 = player("+201000000004", "D", 3.4);
    const r2 = apply(s, me2.id, { tournamentId: "t1", mode: "invite" });
    if (!r2.ok || !r2.inviteToken) throw new Error();
    s.now = () => new Date("2026-12-11T00:00:00Z");
    expect(acceptInvite(s, c.id, r2.inviteToken)).toEqual({ ok: false, error: "expired" });
  });
});

describe("withdraw and decide", () => {
  const twoTeams = () => {
    const a = player("+201000000001", "A", 3.4);
    player("+201000000002", "B", 3.4, "left");
    const c = player("+201000000003", "C", 3.4);
    player("+201000000004", "D", 3.4, "left");
    const e = player("+201000000005", "E", 3.4);
    player("+201000000006", "F", 3.4, "left");
    apply(s, a.id, { tournamentId: "t1", mode: "phone", partnerPhone: "+201000000002" });
    apply(s, c.id, { tournamentId: "t1", mode: "phone", partnerPhone: "+201000000004" });
    apply(s, e.id, { tournamentId: "t1", mode: "phone", partnerPhone: "+201000000006" });
    return { a, c, e };
  };

  it("withdrawing frees the partner to the pool and promotes the waitlist", () => {
    const { a, e } = twoTeams();
    expect(myStatus(s, e.id, "t1")?.team?.status).toBe("waitlist");
    expect(withdraw(s, a.id, "t1")).toEqual({ ok: true });
    expect(myStatus(s, a.id, "t1")).toBeNull();
    const b = [...s.players.values()].find(p => p.name === "B")!;
    expect(myStatus(s, b.id, "t1")).toMatchObject({ mode: "solo", entryStatus: "approved", team: null });
    expect(myStatus(s, e.id, "t1")?.team?.status).toBe("in");
    expect(s.activity.map(x => x.action)).toEqual(expect.arrayContaining(["entry.withdrawn", "team.split", "waitlist.promoted"]));
  });

  it("the organizer approving a held player forms the team", () => {
    s.tournaments.get("t1")!.approvalMode = "manual";
    const a = player("+201000000001", "A", 3.4);
    const b = player("+201000000002", "B", 3.4, "left");
    apply(s, a.id, { tournamentId: "t1", mode: "phone", partnerPhone: b.phone! });
    const entries = [...s.entries.values()];
    expect(entries.every(x => x.status === "pending")).toBe(true);
    decide(s, "org1", entries[0]!.id, true);
    expect(myStatus(s, a.id, "t1")?.team).toBeNull();
    decide(s, "org1", entries[1]!.id, true);
    expect(myStatus(s, a.id, "t1")?.team?.status).toBe("in");
  });

  it("rejecting one player sends the approved partner to the pool", () => {
    s.tournaments.get("t1")!.approvalMode = "manual";
    const a = player("+201000000001", "A", 3.4);
    const b = player("+201000000002", "B", 3.4, "left");
    apply(s, a.id, { tournamentId: "t1", mode: "phone", partnerPhone: b.phone! });
    const [ea, eb] = [...s.entries.values()];
    decide(s, "org1", ea!.id, true);
    decide(s, "org1", eb!.id, false);
    expect(myStatus(s, a.id, "t1")).toMatchObject({ mode: "solo", entryStatus: "approved" });
    // the rejected player still sees the decision on the tournament page
    expect(myStatus(s, b.id, "t1")).toMatchObject({ entryStatus: "rejected", partner: null });
  });

  it("can't withdraw once the draw is out", () => {
    const a = player("+201000000001", "A", 3.4);
    apply(s, a.id, { tournamentId: "t1", mode: "solo" });
    s.tournaments.get("t1")!.status = "running";
    expect(withdraw(s, a.id, "t1")).toEqual({ ok: false, error: "locked" });
  });
});

describe("upsertProfile", () => {
  it("claims a shadow account on first own login", () => {
    const me = player("+201000000001", "A", 3.4);
    apply(s, me.id, { tournamentId: "t1", mode: "phone", partnerPhone: "+201000000002", partner: { name: "B", rating: 3.5, side: "left" } });
    const claimed = upsertProfile(s, "+201000000002", { name: "Bassem", rating: 3.6, side: "left" }, { claim: true });
    expect(claimed).toMatchObject({ name: "Bassem", rating: 3.6 });
    expect(claimed.claimedAt).not.toBeNull();
    expect([...s.players.values()].filter(p => p.phone === "+201000000002")).toHaveLength(1);
  });
});

describe("play types", () => {
  const social = { ...T, id: "s1", playType: "social" as const, approvalMode: "manual" as const, capacity: 1 };
  const comp = { ...T, id: "c1", rules: "Be on time. Golden point at deuce." };
  beforeEach(() => { s.tournaments.set(social.id, { ...social }); s.tournaments.set(comp.id, { ...comp }); });

  it("social: any level is in at once, even if the organizer approves by hand", () => {
    const low = player("+971500000001", "Low", 0.8);
    const r = apply(s, low.id, { tournamentId: "s1", mode: "solo" });
    expect(r).toMatchObject({ ok: true, warnings: [] });
    expect(myStatus(s, low.id, "s1")).toMatchObject({ entryStatus: "approved", mode: "solo", warnings: [] });
  });

  it("social: players sign up alone, never as a team", () => {
    const a = player("+971500000001", "A", 3);
    expect(apply(s, a.id, { tournamentId: "s1", mode: "invite" })).toEqual({ ok: false, error: "social_solo_only" });
    expect(apply(s, a.id, { tournamentId: "s1", mode: "phone", partnerPhone: "+971500000002" }))
      .toEqual({ ok: false, error: "social_solo_only" });
  });

  it("social: full when every place (2 per team) is taken", () => {
    const [a, b, c] = ["1", "2", "3"].map(n => player(`+97150000000${n}`, n, 2));
    expect(apply(s, a!.id, { tournamentId: "s1", mode: "solo" }).ok).toBe(true);
    expect(apply(s, b!.id, { tournamentId: "s1", mode: "solo" }).ok).toBe(true);
    expect(apply(s, c!.id, { tournamentId: "s1", mode: "solo" })).toEqual({ ok: false, error: "full" });
  });

  it("competition with rules: players must agree, and it is recorded", () => {
    const a = player("+971500000001", "A", 3.4);
    expect(apply(s, a.id, { tournamentId: "c1", mode: "solo" })).toEqual({ ok: false, error: "rules_not_agreed" });
    const r = apply(s, a.id, { tournamentId: "c1", mode: "invite", agreedRules: true });
    expect(r.ok).toBe(true);
    const reg = [...s.registrations.values()].find(x => x.tournamentId === "c1")!;
    expect(reg.agreedRulesAt).toEqual(now);
    // the invited partner agrees too
    const b = player("+971500000002", "B", 3.5, "left");
    const token = r.ok ? r.inviteToken! : "";
    expect(acceptInvite(s, b.id, token)).toEqual({ ok: false, error: "rules_not_agreed" });
    expect(acceptInvite(s, b.id, token, true)).toEqual({ ok: true, tournamentId: "c1" });
  });

  it("competition without rules needs no agreement", () => {
    const a = player("+971500000001", "A", 3.4);
    expect(apply(s, a.id, { tournamentId: "t1", mode: "solo" }).ok).toBe(true);
  });
});

describe("sign-up gaps", () => {
  it("a solo competitor can invite a partner and they become a team", () => {
    const a = player("+971500000001", "A", 3.4), b = player("+971500000002", "B", 3.5, "left");
    apply(s, a.id, { tournamentId: "t1", mode: "solo" });
    const inv = invitePartner(s, a.id, "t1");
    expect(inv.ok).toBe(true);
    if (!inv.ok) return;
    expect(acceptInvite(s, b.id, inv.inviteToken).ok).toBe(true);
    expect(myStatus(s, a.id, "t1")).toMatchObject({ mode: "team", partner: { id: b.id }, team: { status: "in" } });
  });

  it("asking twice returns the same open link, and a player with a partner gets none", () => {
    const a = player("+971500000001", "A", 3.4), b = player("+971500000002", "B", 3.5, "left");
    apply(s, a.id, { tournamentId: "t1", mode: "solo" });
    const x = invitePartner(s, a.id, "t1"), y = invitePartner(s, a.id, "t1");
    expect(x).toEqual(y);
    if (x.ok) acceptInvite(s, b.id, x.inviteToken);
    expect(invitePartner(s, a.id, "t1")).toEqual({ ok: false, error: "has_partner" });
  });

  it("the partner left behind after a withdrawal can invite someone new", () => {
    const a = player("+971500000001", "A", 3.4), b = player("+971500000002", "B", 3.5, "left"), c = player("+971500000003", "C", 3.3, "left");
    apply(s, a.id, { tournamentId: "t1", mode: "phone", partnerPhone: b.phone! });
    withdraw(s, a.id, "t1");
    const inv = invitePartner(s, b.id, "t1");
    expect(inv.ok).toBe(true);
    if (inv.ok) expect(acceptInvite(s, c.id, inv.inviteToken).ok).toBe(true);
    expect(myStatus(s, b.id, "t1")?.partner?.id).toBe(c.id);
  });

  it("a rejected player can't sign up again", () => {
    const a = player("+971500000001", "A", 3.4);
    apply(s, a.id, { tournamentId: "t1", mode: "solo" });
    decide(s, "org", myStatus(s, a.id, "t1")!.entryId, false);
    expect(apply(s, a.id, { tournamentId: "t1", mode: "solo" })).toEqual({ ok: false, error: "rejected" });
  });

  it("an invite opened after the captain withdrew says the captain left", () => {
    const a = player("+971500000001", "A", 3.4), b = player("+971500000002", "B", 3.5, "left");
    const r = apply(s, a.id, { tournamentId: "t1", mode: "invite" });
    withdraw(s, a.id, "t1");
    expect(r.ok && acceptInvite(s, b.id, r.inviteToken!)).toEqual({ ok: false, error: "captain_left" });
  });

  it("manual approval: a captain the organizer approved stays approved when the partner joins", () => {
    s.tournaments.get("t1")!.approvalMode = "manual";
    const a = player("+971500000001", "A", 3.4), b = player("+971500000002", "B", 3.5, "left");
    const r = apply(s, a.id, { tournamentId: "t1", mode: "invite" });
    decide(s, "org", myStatus(s, a.id, "t1")!.entryId, true);
    acceptInvite(s, b.id, r.ok ? r.inviteToken! : "");
    expect(myStatus(s, a.id, "t1")?.entryStatus).toBe("approved");
  });
});
