"use server";

import { createClient } from "@/lib/supabase/server";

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
