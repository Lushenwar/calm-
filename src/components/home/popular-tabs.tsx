"use client";

import { useState } from "react";
import { Flame, TrendingUp, Star, Heart } from "lucide-react";
import { Manga } from "@/lib/types";
import { MangaCard } from "@/components/manga/manga-card";
import { getRanked } from "@/lib/actions/ranked";

const TABS = [
  { key: "trending", label: "Trending", icon: Flame },
  { key: "popular", label: "Popular", icon: TrendingUp },
  { key: "top-rated", label: "Top Rated", icon: Star },
  { key: "favorites", label: "Favorites", icon: Heart },
] as const;

export function PopularTabs({ initial }: { initial: Manga[] }) {
  const [active, setActive] = useState<string>("trending");
  const [cache, setCache] = useState<Record<string, Manga[]>>({
    trending: initial,
  });
  const [loading, setLoading] = useState(false);

  const select = async (key: string) => {
    if (key === active) return;
    setActive(key);
    if (cache[key]) return;
    setLoading(true);
    const data = await getRanked(key);
    setCache((c) => ({ ...c, [key]: data }));
    setLoading(false);
  };

  const list = cache[active] ?? [];
  const showSkeleton = loading && !cache[active];

  return (
    <section className="py-10">
      <div className="flex items-end justify-between mb-6 flex-wrap gap-3">
        <div>
          <p className="text-xs font-heading font-semibold text-[#bb86fc] uppercase tracking-[0.2em] mb-1">
            Community Rankings
          </p>
          <h2 className="font-display text-4xl text-[#f2eef8] tracking-wide leading-none">
            What&apos;s <span className="text-[#bb86fc]">Popular</span>
          </h2>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#13131a] border border-white/8">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => select(key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-heading font-semibold transition-all ${
                active === key
                  ? "bg-[#bb86fc]/15 text-[#bb86fc]"
                  : "text-[#9490a8] hover:text-[#f2eef8] hover:bg-white/5"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {showSkeleton ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl bg-[#13131a] animate-pulse"
              style={{ aspectRatio: "2/3" }}
            />
          ))}
        </div>
      ) : list.length > 0 ? (
        <div
          className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 transition-opacity ${
            loading ? "opacity-50" : "opacity-100"
          }`}
        >
          {list.map((m, i) => (
            <MangaCard key={m.id} manga={m} priority={i < 6} />
          ))}
        </div>
      ) : (
        <p className="text-[#5a5670] text-sm font-ui py-8 text-center">
          Couldn&apos;t load this list right now. Try another tab.
        </p>
      )}
    </section>
  );
}
