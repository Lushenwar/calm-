"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Search, Loader2, X } from "lucide-react";
import type { Manga } from "@/lib/types";

/**
 * comick-style live search: results drop down as you type. Debounced, with
 * stale-request cancellation, keyboard nav (↑/↓/Enter/Esc), and click-outside.
 * Reuses the existing POST /api/search (AniList keyword search).
 */
export function SearchBox({
  variant = "desktop",
}: {
  variant?: "desktop" | "mobile";
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Manga[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Debounced fetch as the user types.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      try {
        const res = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: q }),
          signal: ac.signal,
        });
        const data = res.ok ? await res.json() : [];
        setResults(Array.isArray(data) ? data : []);
        setActive(-1);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  // Close the dropdown on outside click.
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const goToManga = (m: Manga) => {
    setOpen(false);
    setQuery("");
    setResults([]);
    router.push(`/manga/${m.id}`);
  };

  const askAI = () => {
    setOpen(false);
    router.push(`/ask?q=${encodeURIComponent(query.trim())}`);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (active >= 0 && results[active]) goToManga(results[active]);
      else if (query.trim().length >= 2) askAI();
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const showDropdown = open && query.trim().length >= 2;

  return (
    <div
      ref={boxRef}
      className={`relative ${variant === "mobile" ? "w-full" : "w-[260px]"}`}
    >
      <div className="flex items-center gap-2 bg-[#1a1a25] border border-white/10 rounded-lg px-3 py-1.5 focus-within:border-[#bb86fc]/40 transition-colors">
        <Search className="w-4 h-4 text-[#5a5670] shrink-0" />
        <input
          type="text"
          value={query}
          placeholder="Search manhwa..."
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="flex-1 min-w-0 bg-transparent text-sm font-ui text-[#f2eef8] placeholder-[#5a5670] outline-none"
        />
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 text-[#bb86fc] animate-spin shrink-0" />
        ) : query ? (
          <button
            onClick={() => {
              setQuery("");
              setResults([]);
            }}
            className="text-[#5a5670] hover:text-[#f2eef8] transition-colors shrink-0"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full mt-2 z-50 glass-surface rounded-xl overflow-hidden shadow-xl shadow-black/50 py-1 max-h-[70vh] overflow-y-auto">
          {results.length > 0 ? (
            <>
              {results.map((m, i) => (
                <button
                  key={m.id}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => goToManga(m)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${
                    active === i ? "bg-[#bb86fc]/15" : "hover:bg-white/5"
                  }`}
                >
                  <div className="relative w-8 h-11 shrink-0 rounded overflow-hidden bg-[#252535]">
                    {m.coverImage && (
                      <Image
                        src={m.coverImage}
                        alt=""
                        fill
                        sizes="32px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-heading font-semibold text-[#f2eef8] truncate">
                      {m.title}
                    </p>
                    <p className="text-[11px] font-ui text-[#5a5670] truncate">
                      {[m.year > 0 ? m.year : null, ...m.genres.slice(0, 2)]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </button>
              ))}
              <button
                onClick={askAI}
                className="w-full px-3 py-2 text-left text-xs font-heading font-semibold text-[#bb86fc] hover:bg-[#bb86fc]/10 transition-colors border-t border-white/5"
              >
                Ask CALM AI about &ldquo;{query.trim()}&rdquo; →
              </button>
            </>
          ) : (
            !loading && (
              <button
                onClick={askAI}
                className="w-full px-3 py-3 text-left text-sm font-ui text-[#9490a8] hover:bg-white/5 transition-colors"
              >
                No matches. Ask CALM AI about &ldquo;{query.trim()}&rdquo; →
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
