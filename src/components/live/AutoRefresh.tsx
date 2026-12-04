"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reload the server data every few seconds while the page is visible. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const i = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, seconds * 1000);
    return () => clearInterval(i);
  }, [router, seconds]);
  return null;
}
