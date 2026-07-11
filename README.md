# CALM — Can AI Locate Manhwa?

A manhwa/webtoon discovery app: browse trending & top-rated titles, read
chapters in-app, save a personal library, and search by natural-language
description. Built on Next.js 16 + Tailwind v4 + shadcn/ui, with Supabase for
auth and per-user data.

> I like reading and I hope you do as well.

## Where the data comes from

CALM pulls almost everything **live from public APIs** and caches it with
Next's `revalidate`. Supabase only stores per-user data.

| Data | Source | Cached |
| --- | --- | --- |
| Trending / top-rated / recently-updated | AniList GraphQL | 1h (`revalidate = 3600`) |
| Ratings (MangaUpdates bayesian) | MangaUpdates | per request |
| Chapter list for a series | MangaDex feed API, rebuilt each load | 1h |
| Chapter page images | MangaDex at-home API | 5m |
| **User library** (saved series, status, progress) | **Supabase** `library` + `series` | — |
| **Chapter likes** | **Supabase** `chapter_likes` | — |
| Auth (email/password) | **Supabase Auth** | — |

**"Recent + popular" updates itself** — it's a live AniList fetch that
revalidates hourly. There is nothing to schedule or cron; Supabase never holds
the catalog. The `chapters` table exists but is currently unused: chapter lists
are rebuilt live from MangaDex on every page load.

## Do I need an account?

Most of the app works anonymously. Only per-user features require sign-in.

| Feature | Account? |
| --- | --- |
| Browse home, trending, top-rated | No |
| Open a series + see its chapter list | No |
| Read chapter pages | No |
| "Ask CALM" search | No |
| Save to Library, set status/progress | **Yes** |
| Like a chapter | **Yes** |

Row-Level Security enforces this: library and likes policies require
`auth.uid() = user_id`.

## How "Ask CALM AI" works today

`src/app/ask/page.tsx` → `POST /api/search` → `searchManhwa()` is a plain
**AniList keyword search** (with a short UX delay). It is **not** an LLM and
does **not** use embeddings yet. The `series.embedding vector(1536)` column and
the "semantic search" copy are scaffolding for a future vector-search feature.
"AI Picks" on the home page is a static heuristic (`score ≥ 8 && popularity
> 40k` in `src/lib/api/mapper.ts`), not personalized to your library.

## Local setup

```bash
npm install
cp .env.local.example .env.local   # fill in your Supabase URL + anon key
npm run dev
```

Apply the database schema once in Supabase → SQL Editor: run
[`supabase/schema.sql`](supabase/schema.sql). Re-running it errors on
already-existing policies; create only the missing objects if you re-run.

## Deploying to Vercel — required checklist

The GitHub import does **not** copy `.env.local`. Every route runs the
middleware (`src/proxy.ts`), which builds a Supabase client, so missing env
vars 500 the entire site.

1. **Env vars** — Vercel → Settings → Environment Variables (all environments):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
2. **Redeploy** after adding them — `NEXT_PUBLIC_*` vars are baked in at build.
3. **Supabase Auth** → URL Configuration → set **Site URL** to your deployed
   domain, so signup-confirmation emails don't link to `localhost`.

## Project layout

```
src/
  app/                 routes (home, /ask, /library, /manga/[id], /manga/[id]/read/[chapterId])
  app/api/search/      AniList keyword search endpoint
  lib/api/             anilist, mangadex, mangaupdates, mapper
  lib/actions/         server actions: auth, library, chapters (+ likes)
  lib/supabase/        server + browser clients
  proxy.ts             Next 16 middleware — refreshes the Supabase session
supabase/schema.sql    tables, RLS, triggers
```

> Next.js 16 renames middleware to `proxy.ts` — see `AGENTS.md`. Read the guides
> in `node_modules/next/dist/docs/` before changing framework-level code.
