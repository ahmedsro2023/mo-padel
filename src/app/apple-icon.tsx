import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

/** iPhones need a PNG for "Add to Home Screen": rendered from public/icon.svg. */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const svg = fs.readFileSync(path.join(process.cwd(), "public", "icon.svg"), "utf8");
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={180} height={180} alt="" />,
    size,
  );
}
