"use client";

import { useState } from "react";
import { ChevronDown, ExternalLink, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Chapter {
  id: string;
  chapter_number: number;
  title: string | null;
  scanlation_group: string;
  upvotes: number;
  release_date: string;
  url: string | null;
}

interface ChaptersTabProps {
  chapters: Chapter[];
  isLoading?: boolean;
}

export function ChaptersTab({ chapters, isLoading }: ChaptersTabProps) {
  const [expanded, setExpanded] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = chapters.filter((ch) =>
    ch.chapter_number.toString().includes(searchTerm) ||
    ch.title?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(5)].map((_, i) => (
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
      {/* Search */}
      <input
        type="text"
        placeholder="Search by chapter number or title..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="w-full px-4 py-2 bg-[#1a1a25] border border-white/8 rounded-lg text-sm font-ui text-[#f2eef8] placeholder-[#5a5670] focus:border-[#bb86fc]/40 outline-none transition-colors"
      />

      {/* List */}
      <div className="space-y-1 max-h-96 overflow-y-auto">
        <AnimatePresence>
          {filtered.map((ch, idx) => (
            <motion.div
              key={ch.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ delay: idx * 0.02 }}
              className="flex items-center gap-3 p-3 rounded-lg bg-[#13131a] border border-white/5 hover:border-[#bb86fc]/20 hover:bg-[#1a1a25] transition-all group"
            >
              {/* Ch # */}
              <div className="flex-shrink-0 w-14">
                <span className="text-sm font-heading font-bold text-[#bb86fc]">
                  Ch.{ch.chapter_number % 1 === 0 ? ch.chapter_number : ch.chapter_number.toFixed(1)}
                </span>
              </div>

              {/* Title + Group */}
              <div className="flex-1 min-w-0">
                {ch.title && (
                  <p className="text-sm font-heading font-semibold text-[#f2eef8] truncate">
                    {ch.title}
                  </p>
                )}
                <p className="text-xs font-ui text-[#9490a8]">
                  {ch.scanlation_group}
                </p>
              </div>

              {/* Date */}
              <div className="text-right flex-shrink-0">
                <p className="text-xs font-ui text-[#5a5670]">
                  {new Date(ch.release_date).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </p>
              </div>

              {/* Upvotes */}
              {ch.upvotes > 0 && (
                <div className="flex items-center gap-1 flex-shrink-0 px-2 py-1 bg-[#bb86fc]/10 rounded-lg">
                  <Zap className="w-3 h-3 text-[#fbbf24]" />
                  <span className="text-xs font-heading font-semibold text-[#fbbf24]">
                    {ch.upvotes}
                  </span>
                </div>
              )}

              {/* Link */}
              {ch.url && (
                <a
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-8 h-8 rounded-lg text-[#5a5670] hover:text-[#bb86fc] hover:bg-[#bb86fc]/10 transition-all opacity-0 group-hover:opacity-100"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Summary */}
      <div className="flex gap-4 text-xs font-ui text-[#5a5670] pt-2">
        <span>{filtered.length} chapters found</span>
        {filtered.length > 0 && (
          <span>Latest: Ch.{filtered[0].chapter_number}</span>
        )}
      </div>
    </div>
  );
}
