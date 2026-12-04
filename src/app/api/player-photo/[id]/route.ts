import { playerPhoto } from "@/lib/data/venues";

const UUID = /^[0-9a-f-]{36}$/i;

/** Profile photos. A photo never changes (a new upload gets a new id), so browsers may keep it for a year. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const photo = UUID.test(id) ? await playerPhoto(id) : null;
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
