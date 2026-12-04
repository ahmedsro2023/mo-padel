/** Shown the moment a console link is clicked, while the page's numbers load. The side menu stays put. */
export default function ConsoleLoading() {
  const bar = "animate-pulse rounded-2xl bg-ink/[.07]";
  return (
    <div aria-busy="true" aria-live="polite" className="px-4 py-6 md:px-8 md:py-8">
      <div className={`${bar} h-8 w-56`} />
      <div className={`${bar} mt-2 h-4 w-80 max-w-full`} />
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className={`${bar} h-28 bg-white`} />)}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className={`${bar} h-72 bg-white`} />
        <div className={`${bar} h-72 bg-white`} />
      </div>
    </div>
  );
}
