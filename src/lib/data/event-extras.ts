export interface ExtrasInput {
  description?: string; endsAt?: string; closesAt?: string; isPrivate?: boolean; courts?: string[]; category?: string;
  socialEntry?: "solo" | "pairs" | "both";
}

/** The optional event details, cleaned. */
export function eventExtras(d: ExtrasInput, startsAt: Date) {
  const time = (v?: string) => { const x = v ? new Date(v) : null; return x && !Number.isNaN(+x) ? x : null; };
  let endsAt = time(d.endsAt);
  if (endsAt && endsAt <= startsAt) endsAt = new Date(+endsAt + 86_400_000); // ends after midnight
  const closesAt = time(d.closesAt);
  return {
    description: d.description?.trim().slice(0, 1500) || null, endsAt, applicationsCloseAt: closesAt,
    isPrivate: !!d.isPrivate, courts: (d.courts ?? []).map(c => c.trim().slice(0, 20)).filter(Boolean).slice(0, 16),
    category: d.category?.trim().slice(0, 30) || null, socialEntry: d.socialEntry ?? "solo",
    closesBad: !!closesAt && closesAt > startsAt,
  };
}
