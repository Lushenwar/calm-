-- ============================================================
-- CALM — Supabase Schema
-- Run this in: Supabase Dashboard → SQL Editor → New query
-- ============================================================

-- pgvector for AI embeddings (future Ask AI feature)
CREATE EXTENSION IF NOT EXISTS vector;

-- ── Series ──────────────────────────────────────────────────
-- Populated when a user first adds a title to their library.
-- Stores AniList metadata so we don't re-fetch on every page load.
CREATE TABLE IF NOT EXISTS series (
  id             TEXT PRIMARY KEY,         -- AniList numeric ID as string
  anilist_id     INTEGER UNIQUE NOT NULL,
  mangadex_id    TEXT UNIQUE,              -- MangaDex UUID for chapter sync
  title          TEXT NOT NULL,
  cover_image    TEXT,
  synopsis       TEXT,
  genres         TEXT[]  DEFAULT '{}',
  themes         TEXT[]  DEFAULT '{}',
  status         TEXT    DEFAULT 'ongoing',
  chapters       INTEGER DEFAULT 0,
  author         TEXT,
  artist         TEXT,
  year           INTEGER,
  rating         DECIMAL(3,1),
  mu_rating      DECIMAL(4,2),             -- MangaUpdates bayesian rating
  embedding      vector(1536),             -- OpenAI text-embedding-3-small
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ── Library ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS library (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  series_id  TEXT REFERENCES series(id)    ON DELETE CASCADE NOT NULL,
  status     TEXT NOT NULL CHECK (status IN (
               'reading', 'completed', 'on-hold', 'dropped', 'plan-to-read'
             )),
  progress   INTEGER DEFAULT 0 CHECK (progress >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, series_id)
);

-- ── Chapters ─────────────────────────────────────────────────
-- Synced from MangaDex API, cached for performance.
-- Each unique chapter number per series is stored once.
CREATE TABLE IF NOT EXISTS chapters (
  id                TEXT PRIMARY KEY,         -- MangaDex chapter UUID
  series_id         TEXT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
  chapter_number    NUMERIC NOT NULL,
  title             TEXT,
  scanlation_group  TEXT NOT NULL,
  upvotes           INTEGER DEFAULT 0,
  release_date      TIMESTAMPTZ NOT NULL,
  url               TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (series_id, chapter_number)
);

-- ── Chapter Likes ────────────────────────────────────────────
-- One row per (user, series, chapter number). Chapters themselves aren't
-- persisted, so likes key on the number directly. Counts are tallied in app.
CREATE TABLE IF NOT EXISTS chapter_likes (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  series_id      TEXT NOT NULL,
  chapter_number NUMERIC NOT NULL,
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, series_id, chapter_number)
);

CREATE INDEX IF NOT EXISTS chapter_likes_series_idx
  ON chapter_likes (series_id);

-- ── Row Level Security ────────────────────────────────────────
ALTER TABLE series        ENABLE ROW LEVEL SECURITY;
ALTER TABLE library       ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapters      ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapter_likes ENABLE ROW LEVEL SECURITY;

-- Chapter likes: anyone can read counts; users own their own likes
CREATE POLICY "chapter_likes_select_all"
  ON chapter_likes FOR SELECT USING (true);

CREATE POLICY "chapter_likes_insert_own"
  ON chapter_likes FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "chapter_likes_delete_own"
  ON chapter_likes FOR DELETE USING (auth.uid() = user_id);

-- Series: anyone can read; authenticated users can upsert (for sync)
CREATE POLICY "series_select_all"
  ON series FOR SELECT USING (true);

CREATE POLICY "series_insert_auth"
  ON series FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "series_update_auth"
  ON series FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Library: users own their rows
CREATE POLICY "library_select_own"
  ON library FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "library_insert_own"
  ON library FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "library_update_own"
  ON library FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "library_delete_own"
  ON library FOR DELETE USING (auth.uid() = user_id);

-- Chapters: anyone can read; system can upsert (for sync)
CREATE POLICY "chapters_select_all"
  ON chapters FOR SELECT USING (true);

CREATE POLICY "chapters_insert_auth"
  ON chapters FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "chapters_update_auth"
  ON chapters FOR UPDATE USING (auth.uid() IS NOT NULL);

-- ── updated_at trigger ────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER series_updated_at
  BEFORE UPDATE ON series
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER library_updated_at
  BEFORE UPDATE ON library
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER chapters_updated_at
  BEFORE UPDATE ON chapters
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
