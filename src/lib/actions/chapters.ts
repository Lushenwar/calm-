"use server";

import { createClient } from "@/lib/supabase/server";
import { searchMangaByTitle, fetchChapters } from "@/lib/api/mangadex";
import { revalidatePath } from "next/cache";

export async function syncChapters(seriesId: string, title: string) {
  try {
    const supabase = await createClient();

    // Find MangaDex ID
    const mangadexId = await searchMangaByTitle(title);
    if (!mangadexId) return { error: "Manga not found on MangaDex" };

    // Update series with mangadex_id
    const { error: updateErr } = await supabase
      .from("series")
      .update({ mangadex_id: mangadexId })
      .eq("id", seriesId);
    if (updateErr) return { error: updateErr.message };

    // Fetch chapters from MangaDex
    const chapters = await fetchChapters(mangadexId);
    if (chapters.length === 0) return { error: "No chapters found" };

    // Parse and insert chapters
    const chapterData = chapters
      .map((ch) => {
        const chNum = parseFloat(ch.attributes.chapter ?? "0");
        const group = ch.relationships
          .find((r) => r.type === "scanlation_group")
          ?.attributes?.name ?? "Unknown";

        return {
          id: ch.id,
          series_id: seriesId,
          chapter_number: chNum,
          title: ch.attributes.title ?? null,
          scanlation_group: group,
          upvotes: 0, // MangaDex doesn't expose upvotes directly
          release_date: ch.attributes.publishAt,
          url: `https://mangadex.org/chapter/${ch.id}`,
        };
      })
      .filter((ch) => ch.chapter_number > 0)
      .sort((a, b) => b.chapter_number - a.chapter_number);

    // Upsert chapters (replace if exists)
    const { error: insertErr } = await supabase
      .from("chapters")
      .upsert(chapterData, { onConflict: "series_id,chapter_number" });
    if (insertErr) return { error: insertErr.message };

    revalidatePath(`/manga/${seriesId}`);
    return { success: true, count: chapterData.length };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Sync failed" };
  }
}

export async function getChapters(seriesId: string) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("chapters")
      .select("*")
      .eq("series_id", seriesId)
      .order("chapter_number", { ascending: false });

    if (error) return [];
    return data ?? [];
  } catch {
    return [];
  }
}
