"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Search, BookOpen, Heart, ExternalLink, ArrowUpDown } from "lucide-react";
import {
  toggleChapterLike,
  type ChapterLikes,
} from "@/lib/actions/chapters";

interface Chapter {
  id: string;
  chapter_number: number;
  title: string | null;
  scanlation_group: string;
  release_date: string | null;
  url: string | null; // direct MangaDex read link when hosted
  search_url: string; // web search for "<title> chapter N <group>"
  hosted: boolean;
}

interface ChaptersTabProps {
  chapters: Chapter[];
  seriesId: string;
  initialLikes: ChapterLikes;
  officialUrl?: string;
  officialSite?: string;
  isLoading?: boolean;
}

function fmtNum(n: number): string {
  return n % 1 === 0 ? n.toString() : n.toFixed(1);
}

export function ChaptersTab({
  chapters,
  seriesId,
  initialLikes,
  officialUrl,
  officialSite,
  isLoading,
}: ChaptersTabProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"chapter" | "likes">("chapter");
  const [counts, setCounts] = useState<Record<string, number>>(
    initialLikes.counts
  );
  const [liked, setLiked] = useState<Set<number>>(
    () => new Set(initialLikes.liked)
  );
  const [, startTransition] = useTransition();

  function like(n: number) {
    // Optimistic: flip local state, reconcile with the server result.
    const wasLiked = liked.has(n);
    const key = String(n);
    setLiked((prev) => {
      const next = new Set(prev);
      if (wasLiked) next.delete(n);
      else next.add(n);
      return next;
    });
    setCounts((prev) => ({
      ...prev,
      [key]: Math.max(0, (prev[key] ?? 0) + (wasLiked ? -1 : 1)),
    }));

    startTransition(async () => {
      const res = await toggleChapterLike(seriesId, n);
      if (res.error === "auth") {
        window.location.href = "/auth/login";
        return;
      }
      if (res.error || (res.liked !== undefined && res.liked === wasLiked)) {
        // Failed or diverged — revert.
        setLiked((prev) => {
          const next = new Set(prev);
          if (wasLiked) next.add(n);
          else next.delete(n);
          return next;
        });
        setCounts((prev) => ({
          ...prev,
          [key]: Math.max(0, (prev[key] ?? 0) + (wasLiked ? 1 : -1)),
        }));
      }
    });
  }

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const rows = term
      ? chapters.filter(
          (ch) =>
            fmtNum(ch.chapter_number).includes(term) ||
            ch.title?.toLowerCase().includes(term) ||
            ch.scanlation_group.toLowerCase().includes(term)
        )
      : chapters;

    if (sortBy === "likes") {
      return [...rows].sort(
        (a, b) =>
          (counts[String(b.chapter_number)] ?? 0) -
            (counts[String(a.chapter_number)] ?? 0) ||
          b.chapter_number - a.chapter_number
      );
    }
    return rows; // already chapter-desc from the server
  }, [chapters, searchTerm, sortBy, counts]);

  const hostedCount = useMemo(
    () => chapters.filter((c) => c.hosted).length,
    [chapters]
  );

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-12 bg-[#1a1a25] rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (chapters.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 text-[#5a5670]">
        <p className="font-ui text-sm">No chapters available yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search + sort */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5a5670]" />
          <input
            type="text"
            placeholder="Search by chapter number, title, or scanlation group..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#1a1a25] border border-white/8 rounded-lg text-sm font-ui text-[#f2eef8] placeholder-[#5a5670] focus:border-[#bb86fc]/40 outline-none transition-colors"
          />
        </div>
        <button
          type="button"
          onClick={() =>
            setSortBy((s) => (s === "chapter" ? "likes" : "chapter"))
          }
          title="Toggle sort order"
          className="flex items-center gap-1.5 px-3 rounded-lg bg-[#1a1a25] border border-white/8 text-sm font-heading font-semibold text-[#9490a8] hover:text-[#bb86fc] hover:border-[#bb86fc]/30 transition-all whitespace-nowrap"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {sortBy === "likes" ? "Most liked" : "Latest"}
        </button>
      </div>

      {/* List — hosted chapters open the in-app reader; gap chapters run a web
          search. Each row carries a like button (comick.io-style). */}
      <div className="space-y-1 max-h-[28rem] overflow-y-auto pr-1">
        {filtered.map((ch) => {
          const n = ch.chapter_number;
          const isLiked = liked.has(n);
          const count = counts[String(n)] ?? 0;
          const readHref = ch.hosted
            ? `/manga/${seriesId}/read/${ch.id}`
            : officialUrl ?? ch.search_url;

          return (
            <div
              key={ch.id}
              className="flex items-center gap-3 p-3 rounded-lg bg-[#13131a] border border-white/5 hover:border-[#bb86fc]/30 hover:bg-[#1a1a25] transition-all group"
            >
              {/* Main clickable area */}
              {ch.hosted ? (
                <Link
                  href={readHref}
                  className="flex items-center gap-3 flex-1 min-w-0"
                >
                  <ChapterInfo ch={ch} officialSite={officialSite} />
                </Link>
              ) : (
                <a
                  href={readHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 flex-1 min-w-0"
                >
                  <ChapterInfo ch={ch} officialSite={officialSite} />
                </a>
              )}

              {/* Date */}
              {ch.release_date && (
                <div className="text-right flex-shrink-0 hidden sm:block">
                  <p className="text-xs font-ui text-[#5a5670]">
                    {new Date(ch.release_date).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
              )}

              {/* Secondary: web search, kept alongside the official link */}
              {!ch.hosted && officialUrl && (
                <a
                  href={ch.search_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Search the web for this chapter"
                  className="flex items-center justify-center w-8 h-8 rounded-lg text-[#5a5670] hover:text-[#bb86fc] hover:bg-white/5 transition-all flex-shrink-0"
                >
                  <Search className="w-3.5 h-3.5" />
                </a>
              )}

              {/* Like */}
              <button
                type="button"
                onClick={() => like(n)}
                title={isLiked ? "Unlike" : "Like this chapter"}
                className={`flex items-center gap-1 px-2 h-8 rounded-lg text-xs font-heading font-bold transition-all flex-shrink-0 ${
                  isLiked
                    ? "text-[#e64980] bg-[#e64980]/10"
                    : "text-[#5a5670] hover:text-[#e64980] hover:bg-[#e64980]/10"
                }`}
              >
                <Heart
                  className="w-3.5 h-3.5"
                  fill={isLiked ? "currentColor" : "none"}
                />
                {count > 0 && count}
              </button>

              {/* Read affordance */}
              {ch.hosted ? (
                <BookOpen className="w-3.5 h-3.5 text-[#5a5670] flex-shrink-0 group-hover:text-[#bb86fc] transition-colors" />
              ) : (
                <ExternalLink className="w-3.5 h-3.5 text-[#5a5670] flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="flex items-center justify-center py-8 text-[#5a5670]">
            <p className="font-ui text-sm">No chapters match “{searchTerm}”</p>
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="flex flex-wrap gap-4 text-xs font-ui text-[#5a5670] pt-2">
        <span>{filtered.length} chapters shown</span>
        <span>{chapters.length} total</span>
        <span>{hostedCount} readable here</span>
      </div>
    </div>
  );
}

function ChapterInfo({
  ch,
  officialSite,
}: {
  ch: Chapter;
  officialSite?: string;
}) {
  return (
    <>
      <div className="flex-shrink-0 w-14">
        <span className="text-sm font-heading font-bold text-[#bb86fc]">
          Ch.{fmtNum(ch.chapter_number)}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        {ch.title && (
          <p className="text-sm font-heading font-semibold text-[#f2eef8] truncate">
            {ch.title}
          </p>
        )}
        <p className="text-xs font-ui text-[#9490a8] truncate">
          {ch.hosted ? (
            <span className="flex items-center gap-1">
              <BookOpen className="w-3 h-3 text-[#7c5cc4]" />
              Read here
              {ch.scanlation_group && <span> · {ch.scanlation_group}</span>}
            </span>
          ) : officialSite ? (
            <span className="flex items-center gap-1">
              <ExternalLink className="w-3 h-3 text-[#7c5cc4]" />
              Read on {officialSite}
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <Search className="w-3 h-3" />
              Search the web
            </span>
          )}
        </p>
      </div>
    </>
  );
}
