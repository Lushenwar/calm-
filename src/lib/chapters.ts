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
 * Fetch the English chapters MangaDex actually hosts for a series. Network-only
 * and independent of MangaUpdates, so callers can run it in parallel with the
 * metadata fetch instead of waterfalling. Best-effort: returns [] on any miss.
 */
export async function fetchHostedChapters(
  title: string,
  altTitles: string[] = []
): Promise<MangaDexChapter[]> {
  try {
    const mangadexId = await searchMangaByTitle([title, ...altTitles]);
    return mangadexId ? await fetchChapters(mangadexId) : [];
  } catch {
    return [];
  }
}

/**
 * Pure: build the full 1..latest directory from the hosted chapters plus a
 * latest-chapter hint (AniList / MangaUpdates). Back-fills every chapter number
 * so the reader sees the whole range, not just what MangaDex happens to host.
 */
export function buildChapterDirectory(
  title: string,
  real: MangaDexChapter[],
  latestHint: number
): { chapters: DisplayChapter[]; latest: number } {
  // One entry per chapter number. The feed is publishAt-desc, so the first time
  // we see a number it's the most recently uploaded translation.
  const byNumber = new Map<number, MangaDexChapter>();
  for (const ch of real) {
    const n = parseFloat(ch.attributes.chapter ?? "");
    if (!Number.isFinite(n) || n <= 0) continue;
    if (!byNumber.has(n)) byNumber.set(n, ch);
  }

  const maxReal = byNumber.size ? Math.max(...byNumber.keys()) : 0;
  const latest = Math.max(Math.floor(latestHint) || 0, Math.ceil(maxReal));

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

  return { chapters, latest };
}
