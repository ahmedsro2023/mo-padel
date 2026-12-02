import { NextResponse, type NextRequest } from "next/server";
import { findSlugByShortCode } from "@/lib/data/tournaments";
import { isShortCode } from "@/lib/links/short-code";

/** mopadel.app/k7q2m → /t/<slug>. For posters and reading a link aloud. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase();
  const slug = isShortCode(code) ? await findSlugByShortCode(code) : null;
  if (!slug) return new NextResponse("Not found", { status: 404 });
  const to = new URL(`/t/${slug}`, req.url);
  req.nextUrl.searchParams.forEach((v, k) => to.searchParams.set(k, v));
  return NextResponse.redirect(to, 308);
}
