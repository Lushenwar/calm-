import { Loader2 } from "lucide-react";

// Instant skeleton while the chapter pages are fetched from MangaDex.
export default function Loading() {
  return (
    <div className="min-h-screen bg-[#0c0c12]">
      <header className="sticky top-0 z-10 backdrop-blur bg-[#0c0c12]/85 border-b border-white/5">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          <div className="h-5 w-16 rounded bg-[#13131a] animate-pulse" />
          <div className="h-5 w-48 rounded bg-[#13131a] animate-pulse" />
        </div>
      </header>
      <div className="max-w-3xl mx-auto flex flex-col gap-1">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="w-full bg-[#13131a] animate-pulse"
            style={{ height: 520 }}
          />
        ))}
      </div>
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-full bg-[#13131a] border border-white/10">
        <Loader2 className="w-4 h-4 text-[#bb86fc] animate-spin" />
        <span className="text-xs font-heading font-semibold text-[#9490a8]">
          Loading chapter…
        </span>
      </div>
    </div>
  );
}
