const ENDPOINT = "https://api.mangaupdates.com/v1";

export interface MURating {
  bayesian_rating: number | null;
  rating_votes: number;
}

export interface MUSeriesRecord {
  series_id: number;
  title: string;
  url: string;
  bayesian_rating: number | null;
  rating_votes: number;
  type: string;
  year: string | null;
  description: string | null;
  associated: Array<{ title: string }>;
  // Highest released chapter MangaUpdates knows about. Best signal for the
  // "current" chapter count of an ongoing manhwa (AniList is often null and
  // MangaDex only hosts a handful of English chapters).
  latest_chapter?: number;
}

async function muFetch<T>(
  path: string,
  init?: RequestInit
): Promise<T | null> {
  try {
    const res = await fetch(`${ENDPOINT}${path}`, {
      ...init,
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function searchByTitle(
  title: string
): Promise<MUSeriesRecord | null> {
  const body = JSON.stringify({
    search: title,
    type: "manhwa",
    perpage: 1,
    page: 1,
  });
  const data = await muFetch<{
    total_hits: number;
    results: Array<{ record: MUSeriesRecord }>;
  }>("/series/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  const rec = data?.results?.[0]?.record ?? null;
  if (!rec) return null;

  // The search endpoint omits latest_chapter — it only lives on the full
  // series record. Without it, latestHint stays 0 and titles MangaDex hosts no
  // English chapters for (licensed webtoons) render an empty chapter list.
  if (rec.latest_chapter == null) {
    const full = await getByID(rec.series_id);
    if (full?.latest_chapter != null) rec.latest_chapter = full.latest_chapter;
  }
  return rec;
}

export async function getByID(id: number): Promise<MUSeriesRecord | null> {
  return muFetch<MUSeriesRecord>(`/series/${id}`);
}
