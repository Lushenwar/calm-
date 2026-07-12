"use client";

import React from "react";
import { User, Palette } from "lucide-react";
import { ChaptersTab } from "@/components/manga/chapters-tab";
import type { ChapterLikes } from "@/lib/actions/chapters";
import type { Manga } from "@/lib/types";

interface MuRecord {
  url: string;
  associated?: Array<{ title: string }>;
}

interface Chapter {
  id: string;
  chapter_number: number;
  title: string | null;
  scanlation_group: string;
  release_date: string | null;
  url: string | null;
  search_url: string;
  hosted: boolean;
}

export function TabsSection({
  manga,
  muRecord,
  chapters,
  likes,
}: {
  manga: Manga;
  muRecord?: MuRecord;
  chapters: Chapter[];
  likes: ChapterLikes;
}) {
  const [activeTab, setActiveTab] = React.useState<"details" | "chapters">(
    "details"
  );

  const tabs = [
    { id: "details", label: "Details" },
    {
      id: "chapters",
      label: `Chapters (${chapters.length})`,
    },
  ] as const;

  const hasTags = manga.genres.length > 0 || manga.themes.length > 0;

  // Merge alternative names from AniList (romaji/native) and MangaUpdates'
  // associated titles, de-duped and excluding the primary title.
  const altTitles = [
    ...new Set(
      [
        ...(manga.altTitles ?? []),
        ...((muRecord?.associated ?? []).map((a) => a.title)),
      ]
        .map((t) => t.trim())
        .filter(Boolean)
    ),
  ]
    .filter((t) => t.toLowerCase() !== manga.title.toLowerCase())
    .slice(0, 12);

  return (
    <div>
      {/* Tab buttons */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg font-heading font-semibold text-sm whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? "bg-[#bb86fc]/15 text-[#bb86fc] border border-[#bb86fc]/25"
                : "text-[#9490a8] hover:text-[#f2eef8] border border-transparent"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Details: synopsis + tags + staff combined */}
      {activeTab === "details" && (
        <div className="space-y-8">
          {/* Synopsis */}
          {manga.synopsis && (
            <div>
              <h3 className="font-heading font-semibold text-[#f2eef8] mb-3">
                Synopsis
              </h3>
              <p className="text-[#9490a8] font-ui text-sm leading-relaxed">
                {manga.synopsis}
              </p>
            </div>
          )}

          {/* Alternative names — shown whether or not a synopsis exists */}
          {altTitles.length > 0 && (
            <div className="pt-4 border-t border-white/5">
              <h3 className="font-heading font-semibold text-[#f2eef8] mb-3">
                Alternative Names
              </h3>
              <div className="flex flex-wrap gap-2">
                {altTitles.map((t) => (
                  <span
                    key={t}
                    className="px-3 py-1.5 bg-[#13131a] border border-white/5 rounded-lg text-xs font-ui text-[#9490a8]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Tags */}
          {hasTags && (
            <div className="pt-4 border-t border-white/5">
              <h3 className="font-heading font-semibold text-[#f2eef8] mb-3">
                Tags
              </h3>
              <div className="flex flex-wrap gap-2">
                {manga.genres.map((g: string) => (
                  <span
                    key={g}
                    className="px-3 py-1.5 bg-[#bb86fc]/10 border border-[#bb86fc]/20 rounded-full text-xs font-heading font-semibold text-[#bb86fc]"
                  >
                    {g}
                  </span>
                ))}
                {manga.themes.map((t: string) => (
                  <span
                    key={t}
                    className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-full text-xs font-heading font-medium text-[#9490a8]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Staff */}
          <div className="pt-4 border-t border-white/5">
            <h3 className="font-heading font-semibold text-[#f2eef8] mb-3">
              Staff
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#13131a] border border-white/5">
                <p className="text-[10px] font-heading font-semibold text-[#5a5670] uppercase tracking-wider mb-1">
                  Author
                </p>
                <p className="font-heading font-semibold text-[#f2eef8] text-sm flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#bb86fc]" />
                  {manga.author}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#13131a] border border-white/5">
                <p className="text-[10px] font-heading font-semibold text-[#5a5670] uppercase tracking-wider mb-1">
                  Artist
                </p>
                <p className="font-heading font-semibold text-[#f2eef8] text-sm flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#bb86fc]" />
                  {manga.artist}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "chapters" && (
        <ChaptersTab
          chapters={chapters}
          seriesId={manga.id}
          initialLikes={likes}
          officialUrl={manga.officialUrl}
          officialSite={manga.officialSite}
        />
      )}
    </div>
  );
}
