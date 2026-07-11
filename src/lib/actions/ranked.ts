"use server";

import { fetchRanked } from "@/lib/api/anilist";
import { mapAniList } from "@/lib/api/mapper";
import type { Manga } from "@/lib/types";

// AniList has no true day/week/month popularity windows, so the tabs map to the
// real ranking signals it does expose.
const SORTS: Record<string, string> = {
  trending: "TRENDING_DESC", // hot right now
  popular: "POPULARITY_DESC", // all-time reads
  "top-rated": "SCORE_DESC",
  favorites: "FAVOURITES_DESC",
};

export async function getRanked(tab: string): Promise<Manga[]> {
  const sort = SORTS[tab] ?? SORTS.trending;
  try {
    const data = await fetchRanked(sort, 18);
    return data.map(mapAniList);
  } catch {
    return [];
  }
}
