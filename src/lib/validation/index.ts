import { z } from "zod";
import { SLUG_MAX, SLUG_MIN, SLUG_RE, RESERVED_SLUGS } from "@/lib/links/slug";
import { COUNTRY_CODE, MOBILE_RE } from "@/lib/region";

export { MOBILE_RE } from "@/lib/region";

/** Accepts 05x…, 5x…, +9715x…, 009715x…, 9715x…, with spaces, dashes or Arabic digits. Returns E.164. */
export function normalizePhone(input: string): string | null {
  let d = input.replace(/[\s\-().]/g, "").replace(/[٠-٩]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
  if (d.startsWith("+971")) d = "0" + d.slice(4);
  else if (d.startsWith("00971")) d = "0" + d.slice(5);
  else if (d.startsWith("971") && d.length === 12) d = "0" + d.slice(3);
  else if (d.startsWith("5") && d.length === 9) d = "0" + d;
  return MOBILE_RE.test(d) ? `${COUNTRY_CODE}${d.slice(1)}` : null;
}

export const phoneSchema = z
  .string()
  .transform((s, ctx) => {
    const p = normalizePhone(s);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "phone.invalid" });
      return z.NEVER;
    }
    return p;
  });

export const ratingSchema = z.number().min(0).max(7).transform(n => Math.round(n * 10) / 10);
export const sideSchema = z.enum(["right", "left", "both"]);

export const profileSchema = z.object({
  name: z.string().trim().min(2, "name.short").max(40),
  rating: ratingSchema,
  side: sideSchema,
});

export const slugSchema = z
  .string()
  .min(SLUG_MIN)
  .max(SLUG_MAX)
  .regex(SLUG_RE)
  .refine(s => !RESERVED_SLUGS.has(s), "slug.reserved");

export const createTournamentSchema = z
  .object({
    name: z.string().trim().min(3).max(60),
    slug: slugSchema,
    startsAt: z.coerce.date(),
    venue: z.string().trim().min(2).max(200),
    levelMin: ratingSchema,
    levelMax: ratingSchema,
    teamCap: z.number().min(0).max(14).nullable().default(null),
    capacity: z.number().int().min(4).max(64),
    format: z.enum(["league", "knockout", "groups_knockout"]),
    matchFormat: z.enum(["oneSet", "bo3"]).default("oneSet"),
    approvalMode: z.enum(["manual", "auto"]).default("auto"),
    prize: z.string().trim().max(120).optional(),
  })
  .refine(t => t.levelMin <= t.levelMax, { path: ["levelMax"], message: "level.range" });

export const applySchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("invite"), tournamentId: z.uuid() }),
  z.object({ mode: z.literal("solo"), tournamentId: z.uuid() }),
  z.object({
    mode: z.literal("phone"),
    tournamentId: z.uuid(),
    partnerPhone: phoneSchema,
    /** only needed when the partner has no account yet */
    partner: profileSchema.optional(),
  }),
]);

export type CreateTournamentInput = z.infer<typeof createTournamentSchema>;
export type ApplyInput = z.infer<typeof applySchema>;

/** Capacity → suggested format (spec §6.1). */
export const suggestFormat = (capacity: number) =>
  capacity <= 8 ? "league" : capacity <= 24 ? "groups_knockout" : "knockout";
