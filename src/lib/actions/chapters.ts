"use server";

import { createClient } from "@/lib/supabase/server";
import {
  searchMangaByTitle,
  fetchChapters,
  type MangaDexChapter,
} from "@/lib/api/mangadex";

/**
 * A single row in the chapter directory. Every chapter number from 1 to the
 * latest known chapter gets a row, whether or not it is hosted on MangaDex:
 *  - `hosted` chapters carry the real scanlation group + a direct read link.
 *  - "gap" chapters (not on MangaDex in English) still appear so the full
 *    range is visible; clicking them runs a web search instead.
 * Every row has a `search_url` ("<title> chapter N <group>") so a click always
 * leads somewhere useful.
 */
export interface DisplayChapter {
  id: string;
  chapter_number: number;
  title: string | null;
  scanlation_group: string; // "" when unknown
  release_date: string | null;
  url: string | null; // direct MangaDex read link when hosted
  search_url: string; // web search for this chapter
  hosted: boolean;
}

function googleSearch(title: string, chapter: number, group: string): string {
  const num = chapter % 1 === 0 ? chapter.toString() : chapter.toFixed(1);
  const q = [title, `chapter ${num}`, group].filter(Boolean).join(" ");
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

/**
 * Build the complete English chapter directory for a series.
 *
 * MangaDex is queried for the chapters it actually hosts (English only), then
 * the range is back-filled up to the latest chapter known from metadata
 * (AniList / MangaUpdates) so the reader sees every chapter 1..latest — not
 * just the one or two MangaDex happens to host.
 */
export async function loadChapterDirectory(
  seriesId: string,
  title: string,
  latestHint: number,
  altTitles: string[] = []
): Promise<{ chapters: DisplayChapter[]; latest: number; error?: string }> {
  try {
    const mangadexId = await searchMangaByTitle([title, ...altTitles]);
    const real: MangaDexChapter[] = mangadexId
      ? await fetchChapters(mangadexId)
      : [];

    // One entry per chapter number. The feed is ordered publishAt-desc, so the
    // first time we see a number it's the most recently uploaded translation.
    const byNumber = new Map<number, MangaDexChapter>();
    for (const ch of real) {
      const n = parseFloat(ch.attributes.chapter ?? "");
      if (!Number.isFinite(n) || n <= 0) continue;
      if (!byNumber.has(n)) byNumber.set(n, ch);
    }

    const maxReal = byNumber.size ? Math.max(...byNumber.keys()) : 0;
    const latest = Math.max(Math.floor(latestHint) || 0, Math.ceil(maxReal));

    // Full integer range 1..latest, plus any fractional chapters MangaDex has.
    const numbers = new Set<number>();
    for (let i = 1; i <= latest; i++) numbers.add(i);
    for (const n of byNumber.keys()) numbers.add(n);

    const chapters: DisplayChapter[] = [...numbers]
      .sort((a, b) => b - a)
      .map((n) => {
        const md = byNumber.get(n);
        const group =
          md?.relationships.find((r) => r.type === "scanlation_group")
            ?.attributes?.name ?? "";
        return {
          id: md?.id ?? `gap-${n}`,
          chapter_number: n,
          title: md?.attributes.title || null,
          scanlation_group: group,
          release_date: md?.attributes.publishAt ?? null,
          url: md ? `https://mangadex.org/chapter/${md.id}` : null,
          search_url: googleSearch(title, n, group),
          hosted: !!md,
        };
      });

    // Best-effort: remember the MangaDex id so other features can reuse it.
    // Chapters themselves are regenerated each load, so we don't depend on the
    // DB being reachable (the project is often paused).
    if (mangadexId) {
      try {
        const supabase = await createClient();
        await supabase
          .from("series")
          .update({ mangadex_id: mangadexId })
          .eq("id", seriesId);
      } catch {
        // Supabase unreachable — ignore, the directory is already built.
      }
    }

    if (chapters.length === 0) {
      return { chapters: [], latest: 0, error: "No chapters found" };
    }
    return { chapters, latest };
  } catch (err) {
    return {
      chapters: [],
      latest: 0,
      error: err instanceof Error ? err.message : "Failed to load chapters",
    };
  }
}

// ── Chapter likes (comick.io-style, but per-user so a click can't spam) ──────
//
// Chapters aren't persisted (they're rebuilt each load), so likes are keyed on
// (series_id, chapter_number) with one row per user. Counts are tallied in JS
// from the like rows — fine at this scale.
// ponytail: O(n) tally over a series' like rows; add a counts RPC if a single
// series ever accumulates enough likes that this query gets heavy.

export interface ChapterLikes {
  counts: Record<string, number>; // chapter_number -> like count
  liked: number[]; // chapter numbers the current user has liked
}

export async function getChapterLikes(seriesId: string): Promise<ChapterLikes> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const [{ data: all }, mine] = await Promise.all([
      supabase
        .from("chapter_likes")
        .select("chapter_number")
        .eq("series_id", seriesId),
      user
        ? supabase
            .from("chapter_likes")
            .select("chapter_number")
            .eq("series_id", seriesId)
            .eq("user_id", user.id)
        : Promise.resolve({ data: [] as { chapter_number: number }[] }),
    ]);

    const counts: Record<string, number> = {};
    for (const row of all ?? []) {
      const k = String(row.chapter_number);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    const liked = (mine.data ?? []).map((r) => Number(r.chapter_number));
    return { counts, liked };
  } catch {
    // Supabase paused/unreachable — no likes, app still works.
    return { counts: {}, liked: [] };
  }
}

/** Toggle the current user's like on a chapter. Returns the new liked state. */
export async function toggleChapterLike(
  seriesId: string,
  chapterNumber: number
): Promise<{ liked?: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "auth" };

  const { data: existing } = await supabase
    .from("chapter_likes")
    .select("id")
    .eq("user_id", user.id)
    .eq("series_id", seriesId)
    .eq("chapter_number", chapterNumber)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("chapter_likes")
      .delete()
      .eq("id", existing.id);
    if (error) return { error: error.message };
    return { liked: false };
  }

  const { error } = await supabase
    .from("chapter_likes")
    .insert({ user_id: user.id, series_id: seriesId, chapter_number: chapterNumber });
  if (error) return { error: error.message };
  return { liked: true };
}
