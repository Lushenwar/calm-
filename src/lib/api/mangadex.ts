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
  };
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

export async function searchMangaByTitle(title: string): Promise<string | null> {
  try {
    const data = await mdFetch<{ data: MangaDexManga[] }>(
      "/manga",
      {
        title,
        limit: "5",
        "includes[]": "author,artist",
      }
    );
    return data.data[0]?.id ?? null;
  } catch {
    return null;
  }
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
