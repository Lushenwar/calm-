import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Search } from "lucide-react";
import { getChapterPages, fetchChapterMeta } from "@/lib/api/mangadex";

interface PageProps {
  params: Promise<{ id: string; chapterId: string }>;
}

// Pages come straight from MangaDex's at-home servers, so don't cache long.
export const revalidate = 300;

export default async function ReaderPage({ params }: PageProps) {
  const { id, chapterId } = await params;

  const [pages, meta] = await Promise.all([
    getChapterPages(chapterId),
    fetchChapterMeta(chapterId),
  ]);

  if (!meta && pages.length === 0) notFound();

  const label = meta?.chapter ? `Chapter ${meta.chapter}` : "Chapter";

  return (
    <div className="min-h-screen bg-[#0c0c12]">
      {/* Sticky header */}
      <header className="sticky top-0 z-10 backdrop-blur bg-[#0c0c12]/85 border-b border-white/5">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          <Link
            href={`/manga/${id}`}
            className="flex items-center gap-1.5 text-[#9490a8] hover:text-[#bb86fc] transition-colors font-heading text-sm font-semibold"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </Link>
          <div className="flex-1 min-w-0">
            <p className="font-heading font-bold text-[#f2eef8] text-sm truncate">
              {label}
              {meta?.title && (
                <span className="text-[#9490a8] font-normal"> · {meta.title}</span>
              )}
            </p>
          </div>
          <span className="text-xs font-ui text-[#5a5670] shrink-0">
            {pages.length} pages
          </span>
        </div>
      </header>

      {/* Vertical webtoon strip */}
      {pages.length > 0 ? (
        <div className="max-w-3xl mx-auto">
          {pages.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt={`Page ${i + 1}`}
              loading={i < 2 ? "eager" : "lazy"}
              className="w-full block select-none"
            />
          ))}
          <div className="py-10 text-center">
            <Link
              href={`/manga/${id}`}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#bb86fc]/15 border border-[#bb86fc]/25 text-[#bb86fc] font-heading font-semibold text-sm rounded-lg hover:bg-[#bb86fc]/25 transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
              Back to series
            </Link>
          </div>
        </div>
      ) : (
        // Chapter exists on MangaDex's index but pages weren't served (removed,
        // rate-limited, or unavailable) — fall back to a web search.
        <div className="max-w-3xl mx-auto px-4 py-24 text-center">
          <p className="font-heading text-[#f2eef8] mb-2">
            Pages aren&apos;t available to read here right now.
          </p>
          <p className="font-ui text-sm text-[#9490a8] mb-6">
            MangaDex didn&apos;t serve this chapter. Try searching the web for it.
          </p>
          <a
            href={`https://www.google.com/search?q=${encodeURIComponent(
              `${label}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#13131a] border border-white/10 text-[#9490a8] font-heading font-semibold text-sm rounded-lg hover:text-[#f2eef8] transition-all"
          >
            <Search className="w-4 h-4" />
            Search the web
          </a>
        </div>
      )}
    </div>
  );
}
