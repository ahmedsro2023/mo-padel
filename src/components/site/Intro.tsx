"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LogoMark } from "./Logo";

const KEY = "mp_intro_seen";

/**
 * First visit to the home page only: the racket swings in, the ball drops onto it, the name rises,
 * then the screen opens in a circle. ~2 s, tap to skip, never for reduced motion or returning visitors.
 * Shown after mount (not server-rendered) so tournament links and crawlers never see it.
 */
export function Intro({ tagline }: { tagline: string }) {
  const [phase, setPhase] = useState<"off" | "play" | "leave">("off");

  useEffect(() => {
    let seen = false;
    try { seen = localStorage.getItem(KEY) === "1"; localStorage.setItem(KEY, "1"); } catch { /* private mode: show once per load */ }
    if (seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPhase("play");
    const a = setTimeout(() => setPhase("leave"), 1600);
    const b = setTimeout(() => setPhase("off"), 2200);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);

  if (phase === "off") return null;
  // straight on <body>: the page wrapper's entrance animation would otherwise trap it under the header
  return createPortal(
    <div role="presentation" onClick={() => setPhase("off")}
      className={`intro fixed inset-0 z-[100] grid cursor-pointer place-items-center bg-[linear-gradient(160deg,#2a4cff,#1638E8_50%,#0A1A5C)] ${phase === "leave" ? "intro-leave" : ""}`}>
      <div className="flex flex-col items-center text-white">
        <div className="intro-mark relative">
          <LogoMark size={132} />
          <span className="intro-ball absolute size-7 rounded-full bg-[radial-gradient(circle_at_35%_30%,#f4ffc0,#D6FF2E_50%,#a9cc00)] shadow-[0_0_30px_rgb(214_255_46/0.8)]" />
        </div>
        <p className="intro-word mt-6 font-display text-5xl font-extrabold tracking-tight" dir="ltr">
          mo<span className="text-neon">padel</span>
        </p>
        <p className="intro-word mt-2 text-white/75 [animation-delay:.55s]">{tagline}</p>
      </div>
    </div>,
    document.body,
  );
}
