// Shown instantly on navigation while the server component fetches. Mirrors the
// detail page layout so the shell doesn't jump when real content arrives.
export default function Loading() {
  return (
    <div>
      <div
        className="w-full bg-[#13131a] animate-pulse"
        style={{ height: 360 }}
      />
      <div className="max-w-7xl mx-auto px-6 pt-20 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-6">
            <div className="flex gap-3">
              <div className="h-11 w-40 rounded-lg bg-[#13131a] animate-pulse" />
              <div className="h-11 w-28 rounded-lg bg-[#13131a] animate-pulse" />
            </div>
            <div className="space-y-2.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 rounded-lg bg-[#13131a] animate-pulse"
                />
              ))}
            </div>
          </div>
          <div className="space-y-6">
            <div className="h-64 rounded-2xl bg-[#13131a] animate-pulse" />
            <div className="h-40 rounded-2xl bg-[#13131a] animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
