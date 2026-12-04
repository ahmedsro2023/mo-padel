/** Shown the moment a link is clicked, while the next page loads. */
export default function SiteLoading() {
  const bar = "animate-pulse rounded-[24px] bg-white/[.06]";
  return (
    <div aria-busy="true" aria-live="polite" className="mx-auto w-full max-w-6xl px-4 py-8 md:px-6">
      <div className={`${bar} h-10 w-64`} />
      <div className={`${bar} mt-3 h-4 w-96 max-w-full`} />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className={`${bar} h-64`} />)}
      </div>
    </div>
  );
}
