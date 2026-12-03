import { useId } from "react";

/**
 * Mo Padel mark: a padel racket face (solid, drilled with holes, short handle) caught mid-swing,
 * with the neon ball. Same drawing as public/icon.svg.
 */
export function LogoMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a4cff" />
          <stop offset=".55" stopColor="#1638E8" />
          <stop offset="1" stopColor="#0A1A5C" />
        </linearGradient>
        <radialGradient id={`${id}b`} cx=".35" cy=".3" r=".75">
          <stop offset="0" stopColor="#f4ffc0" />
          <stop offset=".5" stopColor="#D6FF2E" />
          <stop offset="1" stopColor="#a9cc00" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id}g)`} />
      <g transform="rotate(-32 30 34)">
        <ellipse cx="30" cy="27" rx="12.5" ry="14.5" fill="#fff" />
        <path d="M24.5 39.5 Q30 45 35.5 39.5 L33 46 H27 Z" fill="#fff" />
        <rect x="27.2" y="44" width="5.6" height="14" rx="2.8" fill="#fff" />
        <g fill="#1638E8">
          <circle cx="25" cy="20" r="1.7" /><circle cx="30" cy="18.5" r="1.7" /><circle cx="35" cy="20" r="1.7" />
          <circle cx="22.5" cy="26" r="1.7" /><circle cx="27.5" cy="25.5" r="1.7" /><circle cx="32.5" cy="25.5" r="1.7" /><circle cx="37.5" cy="26" r="1.7" />
          <circle cx="25" cy="32" r="1.7" /><circle cx="30" cy="33" r="1.7" /><circle cx="35" cy="32" r="1.7" />
        </g>
      </g>
      <circle cx="47.5" cy="16.5" r="7.5" fill={`url(#${id}b)`} />
      <path d="M41.5 13.5 Q47.5 17 53 13.2" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Mark + wordmark. The wordmark stays Latin in both languages: it's the brand. */
export function Logo({ size = 32, onDark, withArabic }: { size?: number; onDark?: boolean; withArabic?: string }) {
  return (
    <span className="flex items-center gap-2.5" dir="ltr">
      <LogoMark size={size} />
      <span className="flex flex-col leading-none">
        <span className={`font-display text-xl font-extrabold tracking-tight ${onDark ? "text-white" : "text-ink"}`}>
          mo<span className={onDark ? "text-neon" : "text-blue"}>padel</span>
        </span>
        {withArabic && <span className={`mt-0.5 text-[11px] font-semibold ${onDark ? "text-white/60" : "text-muted"}`}>{withArabic}</span>}
      </span>
    </span>
  );
}
