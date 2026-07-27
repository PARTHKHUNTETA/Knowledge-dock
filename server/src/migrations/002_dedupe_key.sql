-- Lets the ingest controllers detect "this file/URL is already a source in
-- this notebook" so re-adding it replaces the existing document instead of
-- creating a duplicate. Holds a sha256 hex digest for uploaded files/
-- transcripts, or a normalized URL/videoId for web/YouTube sources.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS dedupe_key TEXT;

CREATE INDEX IF NOT EXISTS documents_notebook_dedupe_idx
  ON documents(notebook_id, source_type, dedupe_key);
