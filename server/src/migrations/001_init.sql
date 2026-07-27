-- KnowledgeDock entity store (replaces Redis notebook/source keys).
-- Chunks/embeddings stay in Qdrant; BullMQ stays on Redis.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  name          TEXT,
  password_hash TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$ BEGIN
  CREATE TYPE document_source_type AS ENUM ('file', 'web', 'youtube', 'transcript');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE document_status AS ENUM ('indexing', 'indexed', 'failed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS notebooks (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL DEFAULT 'Untitled notebook',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notebooks_user_id_idx ON notebooks(user_id);
CREATE INDEX IF NOT EXISTS notebooks_user_created_idx ON notebooks(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS documents (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notebook_id       UUID NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  title             TEXT NOT NULL,
  source_type       document_source_type NOT NULL,
  status            document_status NOT NULL DEFAULT 'indexing',
  url               TEXT,
  original_filename TEXT,
  mime_type         TEXT,
  error             TEXT,
  job_id            TEXT,
  chunk_count       INT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS documents_notebook_id_idx ON documents(notebook_id);
CREATE INDEX IF NOT EXISTS documents_notebook_created_idx ON documents(notebook_id, created_at DESC);
CREATE INDEX IF NOT EXISTS documents_notebook_status_idx ON documents(notebook_id, status);
