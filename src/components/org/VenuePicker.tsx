"use client";

import { useRef, useState, useTransition } from "react";
import { saveVenueAction } from "@/app/actions/org";
import { useT } from "@/i18n/client";
import type { Venue } from "@/lib/data/venues";
import { resizePhoto } from "@/lib/image/resize";
import { Field } from "../auth/LoginFlow";
import { Icon } from "../ui";

/**
 * The organizer's saved places as photo cards. "Add a new place" saves name, area, map link and a
 * court photo (resized here first); the new place is picked at once and offered in every later tournament.
 */
export function VenuePicker({ venues: initial, value, onChange }: {
  venues: Venue[]; value: string | null; onChange: (v: Venue) => void;
}) {
  const t = useT();
  const [venues, setVenues] = useState(initial);
  const [editing, setEditing] = useState<Venue | "new" | null>(initial.length ? null : "new");
  const [saved, setSaved] = useState(false);

  const done = (v: Venue) => {
    setVenues(list => [...list.filter(x => x.id !== v.id), v].sort((a, b) => a.name.localeCompare(b.name)));
    onChange(v);
    setEditing(null);
    setSaved(true);
  };
  const selected = venues.find(v => v.id === value);

  return (
    <div>
      {venues.length > 0 && (
        <>
          <p className="mt-1 text-[13px] text-muted">{t.place.pick}</p>
          <div className="no-scrollbar -mx-1 mt-2 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label={t.place.pick}>
            {venues.map(v => {
              const on = v.id === value;
              return (
                <button key={v.id} type="button" role="radio" aria-checked={on} onClick={() => { onChange(v); setSaved(false); }}
                  className={`relative w-40 flex-none snap-start overflow-hidden rounded-2xl bg-white text-start ring-offset-2 transition ${on ? "ring-4 ring-blue" : "ring-1 ring-ink/10"}`}>
                  <span className="relative block aspect-[4/3] bg-[linear-gradient(135deg,#1638E8,#0A1A5C)]">
                    {v.photoUrl
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={v.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
                      : <span className="grid size-full place-items-center text-white/70"><Icon name="pin" className="size-7" /></span>}
                    {on && <span className="absolute end-2 top-2 grid size-6 place-items-center rounded-full bg-neon text-ink"><Icon name="check" className="size-4" /></span>}
                  </span>
                  <span className="block px-3 py-2">
                    <span className="line-clamp-1 text-sm font-bold">{v.name}</span>
                    <span className="line-clamp-1 text-[12px] text-muted">{v.area || " "}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
      {saved && <p role="status" className="mt-2 flex items-center gap-1 text-[13px] font-semibold text-ok"><Icon name="check" className="size-4" /> {t.place.saved}</p>}

      {editing ? (
        <PlaceForm key={editing === "new" ? "new" : editing.id} venue={editing === "new" ? null : editing}
          onSaved={done} onCancel={venues.length ? () => setEditing(null) : undefined} />
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => { setEditing("new"); setSaved(false); }}
            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-blue/50 px-4 py-2 text-sm font-semibold text-blue">
            <Icon name="plus" className="size-4" /> {t.place.add}
          </button>
          {selected && (
            <button type="button" onClick={() => { setEditing(selected); setSaved(false); }}
              className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-semibold">
              {selected.photoUrl ? t.place.edit : t.place.addPhoto}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function PlaceForm({ venue, onSaved, onCancel }: { venue: Venue | null; onSaved: (v: Venue) => void; onCancel?: () => void }) {
  const t = useT();
  const [name, setName] = useState(venue?.name ?? "");
  const [area, setArea] = useState(venue?.area ?? "");
  const [mapUrl, setMapUrl] = useState(venue?.mapUrl ?? "");
  const [photo, setPhoto] = useState<{ blob: Blob; width: number; height: number; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const r = await resizePhoto(file);
      if (photo) URL.revokeObjectURL(photo.preview);
      setPhoto({ ...r, preview: URL.createObjectURL(r.blob) });
    } catch {
      setError(t.place.err.photo);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = () => {
    setError(null);
    if (name.trim().length < 2) return setError(t.place.err.name);
    const f = new FormData();
    if (venue) f.set("id", venue.id);
    f.set("name", name.trim());
    f.set("area", area.trim());
    f.set("mapUrl", mapUrl.trim());
    if (photo) {
      f.set("photo", new File([photo.blob], photo.blob.type === "image/webp" ? "court.webp" : "court.jpg", { type: photo.blob.type }));
      f.set("width", String(photo.width));
      f.set("height", String(photo.height));
    }
    start(async () => {
      const r = await saveVenueAction(f);
      if (r.ok) onSaved(r.venue);
      else setError(t.place.err[r.error]);
    });
  };

  const preview = photo?.preview ?? venue?.photoUrl ?? null;
  return (
    <div className="mt-3 rounded-2xl border border-ink/10 bg-white/70 p-4">
      <p className="font-bold">{venue ? t.place.edit : t.place.add}</p>
      <label htmlFor="pName" className="mt-3 block text-sm font-semibold">{t.place.name}</label>
      <Field><input id="pName" maxLength={80} placeholder={t.place.namePh} value={name} onChange={e => setName(e.target.value)}
        className="min-w-0 flex-1 bg-transparent py-3 text-[16px] outline-none" /></Field>
      <label htmlFor="pArea" className="mt-3 block text-sm font-semibold">{t.place.area}</label>
      <Field><input id="pArea" maxLength={60} placeholder={t.place.areaPh} value={area} onChange={e => setArea(e.target.value)}
        className="min-w-0 flex-1 bg-transparent py-3 text-[16px] outline-none" /></Field>
      <label htmlFor="pMap" className="mt-3 block text-sm font-semibold">{t.place.map}</label>
      <Field ltr><input id="pMap" type="url" inputMode="url" placeholder={t.place.mapPh} value={mapUrl} onChange={e => setMapUrl(e.target.value)}
        className="min-w-0 flex-1 bg-transparent py-3 text-[15px] outline-none" /></Field>

      <p className="mt-3 text-sm font-semibold">{t.place.photo}</p>
      <p className="text-[13px] text-muted">{t.place.photoHint}</p>
      <div className="mt-2 flex items-center gap-3">
        <span className="relative grid aspect-[4/3] w-32 flex-none place-items-center overflow-hidden rounded-xl bg-ink/5 text-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <Icon name="camera" className="size-7" />}
          {busy && <span className="absolute inset-0 grid place-items-center bg-white/80 text-[12px] font-semibold">{t.place.resizing}</span>}
        </span>
        <label className="cursor-pointer rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-semibold">
          {preview ? t.place.change : t.place.choose}
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={e => pick(e.target.files?.[0])} />
        </label>
      </div>

      {error && <p role="alert" className="mt-3 text-sm font-semibold text-[#c42a43]">{error}</p>}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={save} disabled={pending || busy}
          className="flex-1 rounded-full bg-ink px-4 py-3 font-bold text-white disabled:opacity-60">{pending ? "…" : t.place.save}</button>
        {onCancel && <button type="button" onClick={onCancel} className="rounded-full px-4 py-3 font-semibold text-muted">{t.place.cancel}</button>}
      </div>
    </div>
  );
}
