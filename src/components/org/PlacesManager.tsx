"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import type { Venue } from "@/lib/data/venues";
import { Icon } from "../ui";
import { PlaceForm } from "./VenuePicker";

/** The organizer's places as photo cards; add a new one or edit any card in place. */
export function PlacesManager({ venues: initial }: { venues: Venue[] }) {
  const t = useT();
  const router = useRouter();
  const [venues, setVenues] = useState(initial);
  const [editing, setEditing] = useState<Venue | "new" | null>(null);

  const saved = (v: Venue) => {
    setVenues(list => [...list.filter(x => x.id !== v.id), v].sort((a, b) => a.name.localeCompare(b.name)));
    setEditing(null);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      {editing ? (
        <div className="max-w-xl">
          <PlaceForm key={editing === "new" ? "new" : editing.id} venue={editing === "new" ? null : editing}
            onSaved={saved} onCancel={() => setEditing(null)} />
        </div>
      ) : (
        <button type="button" onClick={() => setEditing("new")}
          className="inline-flex w-fit items-center gap-1.5 rounded-full bg-neon px-5 py-2.5 text-sm font-bold text-ink">
          <Icon name="plus" className="size-4" /> {t.con.addPlace}
        </button>
      )}

      {venues.length === 0 && !editing && (
        <p className="rounded-2xl border border-dashed border-white/20 p-6 text-center text-white/60">{t.con.noPlaces}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {venues.map(v => (
          <article key={v.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#0b2150]">
            <div className="relative aspect-[16/10] bg-[linear-gradient(135deg,#1638E8,#0A1A5C)]">
              {v.photoUrl
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={v.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
                : <span className="grid size-full place-items-center text-white/60"><Icon name="pin" className="size-8" /></span>}
            </div>
            <div className="flex items-center gap-2 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-display font-bold">{v.name}</p>
                <p className="truncate text-[13px] text-white/60">{v.area || " "}</p>
              </div>
              {v.mapUrl && (
                <a href={v.mapUrl} target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 text-[13px] font-semibold">
                  <Icon name="pin" className="size-3.5" /> {t.con.openMap}
                </a>
              )}
              <button type="button" onClick={() => { setEditing(v); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                className="rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold hover:bg-white/15">{t.place.edit}</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
