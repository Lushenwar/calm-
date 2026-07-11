const ENDPOINT = "https://api.mangadex.org";

export interface MangaDexChapter {
  id: string;
  attributes: {
    chapter: string | null;
    title: string | null;
    publishAt: string;
    updatedAt: string;
    pages: number;
  };
  relationships: Array<{
    id: string;
    type: "scanlation_group" | "manga" | "user";
    attributes?: {
      name?: string;
    };
  }>;
}

export interface MangaDexManga {
  id: string;
  attributes: {
    title: Record<string, string>;
    altTitles?: Array<Record<string, string>>;
  };
}

// Normalize a title for comparison: lowercase, drop punctuation, collapse
// spaces. Keeps unicode letters/numbers so Korean native titles still compare.
function normTitle(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// 0..1 similarity between two titles. Exact = 1, substring = 0.9, else token
// Jaccard. Good enough to tell "Omniscient Reader" ≈ "Omniscient Reader's
// Viewpoint" (0.9) apart from an unrelated series.
function titleSim(a: string, b: string): number {
  const na = normTitle(a);
  const nb = normTitle(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.9;
  // Ignore spacing differences, e.g. "Wind Breaker" vs "Windbreaker".
  const ca = na.replace(/ /g, "");
  const cb = nb.replace(/ /g, "");
  if (ca === cb || ca.includes(cb) || cb.includes(ca)) return 0.9;
  const sa = new Set(na.split(" "));
  const sb = new Set(nb.split(" "));
  const inter = [...sa].filter((x) => sb.has(x)).length;
  const uni = new Set([...sa, ...sb]).size;
  return uni ? inter / uni : 0;
}

// Every title MangaDex knows for a candidate (primary + alt, all languages).
function candidateTitles(m: MangaDexManga): string[] {
  const out = Object.values(m.attributes.title ?? {});
  for (const alt of m.attributes.altTitles ?? []) {
    out.push(...Object.values(alt));
  }
  return out;
}

export interface MangaDexStatistics {
  [mangaId: string]: {
    rating?: { average: number };
    follows: number;
  };
}

async function mdFetch<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(ENDPOINT + path);
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.append(k, v));
  }

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    next: { revalidate: 3600 },
  });

  if (!res.ok) throw new Error(`MangaDex ${res.status}`);
  return res.json();
}

/**
 * Find the MangaDex id for a series given its known titles (English, romaji,
 * native — pass as many as you have). Searches with each title and returns the
 * candidate whose own titles best match ours, so a title-name mismatch (e.g.
 * "Omniscient Reader" vs MangaDex's "Omniscient Reader's Viewpoint") no longer
 * silently yields the wrong series or nothing. Returns null if nothing clears
 * the confidence threshold — better no chapters than the wrong series'.
 */
export async function searchMangaByTitle(
  titles: string | string[]
): Promise<string | null> {
  const wanted = (Array.isArray(titles) ? titles : [titles]).filter(Boolean);
  if (!wanted.length) return null;

  let best: { id: string; score: number } | null = null;
  for (const q of wanted) {
    let data: { data: MangaDexManga[] };
    try {
      data = await mdFetch<{ data: MangaDexManga[] }>("/manga", {
        title: q,
        limit: "10",
      });
    } catch {
      continue;
    }
    for (const cand of data.data) {
      const score = Math.max(
        0,
        ...candidateTitles(cand).flatMap((ct) =>
          wanted.map((w) => titleSim(w, ct))
        )
      );
      if (!best || score > best.score) best = { id: cand.id, score };
    }
    // A confident hit on this query — no need to try the remaining titles.
    if (best && best.score >= 0.9) break;
  }

  return best && best.score >= 0.5 ? best.id : null;
}

export async function fetchChapters(mangaId: string): Promise<MangaDexChapter[]> {
  try {
    const data = await mdFetch<{ data: MangaDexChapter[] }>(
      `/manga/${mangaId}/feed`,
      {
        limit: "500",
        "order[chapter]": "desc",
        "order[publishAt]": "desc",
        "includes[]": "scanlation_group",
        "translatedLanguage[]": "en",
      }
    );
    return data.data;
  } catch {
    return [];
  }
}

/**
 * Fetch the ordered page image URLs for a single chapter via MangaDex's
 * at-home API — the documented, allowed way to serve chapter pages.
 * Returns [] for gap chapters (fake ids) or when the chapter isn't reachable.
 */
export async function getChapterPages(chapterId: string): Promise<string[]> {
  // Gap chapters carry a synthetic id and have no pages to serve.
  if (!chapterId || chapterId.startsWith("gap-")) return [];
  try {
    const data = await mdFetch<{
      baseUrl: string;
      chapter: { hash: string; data: string[] };
    }>(`/at-home/server/${chapterId}`);
    const { baseUrl, chapter } = data;
    return chapter.data.map((f) => `${baseUrl}/data/${chapter.hash}/${f}`);
  } catch {
    return [];
  }
}

/** Chapter number + title for a single chapter, for the reader header. */
export async function fetchChapterMeta(
  chapterId: string
): Promise<{ chapter: string | null; title: string | null } | null> {
  if (!chapterId || chapterId.startsWith("gap-")) return null;
  try {
    const data = await mdFetch<{ data: MangaDexChapter }>(
      `/chapter/${chapterId}`
    );
    return {
      chapter: data.data.attributes.chapter,
      title: data.data.attributes.title,
    };
  } catch {
    return null;
  }
}

export async function fetchStatistics(mangaIds: string[]): Promise<MangaDexStatistics> {
  try {
    const data = await mdFetch<{ statistics: MangaDexStatistics }>(
      "/statistics/manga",
      { manga: mangaIds.join(",") }
    );
    return data.statistics;
  } catch {
    return {};
  }
}
