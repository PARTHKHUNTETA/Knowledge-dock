import { pool, getDefaultUserId } from "./db.js";

function mapNotebook(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

function mapSource(row) {
  if (!row) return null;
  return {
    id: row.id,
    notebookId: row.notebook_id,
    title: row.title,
    sourceType: row.source_type,
    status: row.status,
    url: row.url ?? undefined,
    originalFilename: row.original_filename ?? undefined,
    mimeType: row.mime_type ?? undefined,
    error: row.error ?? undefined,
    jobId: row.job_id ?? undefined,
    chunkCount: row.chunk_count ?? undefined,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

const SOURCE_PATCH_COLUMNS = {
  title: "title",
  status: "status",
  url: "url",
  originalFilename: "original_filename",
  mimeType: "mime_type",
  error: "error",
  jobId: "job_id",
  chunkCount: "chunk_count",
};

export async function createNotebook(title) {
  const userId = await getDefaultUserId();
  const { rows } = await pool.query(
    `INSERT INTO notebooks (user_id, title)
     VALUES ($1, $2)
     RETURNING *`,
    [userId, title?.trim() || "Untitled notebook"]
  );
  return mapNotebook(rows[0]);
}

export async function listNotebooks() {
  // Until auth exists, return every notebook (all owned by the seed user).
  const { rows } = await pool.query(
    `SELECT * FROM notebooks ORDER BY created_at DESC`
  );
  return rows.map(mapNotebook);
}

export async function getNotebook(id) {
  const { rows } = await pool.query(`SELECT * FROM notebooks WHERE id = $1`, [
    id,
  ]);
  return mapNotebook(rows[0]);
}

export async function renameNotebook(id, title) {
  const { rows } = await pool.query(
    `UPDATE notebooks
     SET title = $2, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [id, title?.trim() || "Untitled notebook"]
  );
  return mapNotebook(rows[0]);
}

export async function deleteNotebook(id) {
  await pool.query(`DELETE FROM notebooks WHERE id = $1`, [id]);
}

/**
 * Persist document metadata (no file body). API still calls these “sources”.
 * @param {{
 *   id: string,
 *   notebookId: string,
 *   title: string,
 *   sourceType: 'file'|'web'|'youtube'|'transcript',
 *   jobId?: string,
 *   url?: string,
 *   originalFilename?: string,
 *   mimeType?: string,
 *   dedupeKey?: string,
 * }} input
 */
export async function createSource({
  id,
  notebookId,
  title,
  sourceType,
  jobId,
  url,
  originalFilename,
  mimeType,
  dedupeKey,
}) {
  const { rows } = await pool.query(
    `INSERT INTO documents (
       id, notebook_id, title, source_type, status,
       job_id, url, original_filename, mime_type, dedupe_key
     ) VALUES ($1, $2, $3, $4, 'indexing', $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      id,
      notebookId,
      title,
      sourceType,
      jobId ?? null,
      url ?? null,
      originalFilename ?? null,
      mimeType ?? null,
      dedupeKey ?? null,
    ]
  );
  return mapSource(rows[0]);
}

export async function getSource(id) {
  const { rows } = await pool.query(`SELECT * FROM documents WHERE id = $1`, [
    id,
  ]);
  return mapSource(rows[0]);
}

/**
 * Find the most recent source in a notebook that was ingested from the same
 * underlying file/URL, so ingest controllers can replace it in place instead
 * of indexing a duplicate alongside it.
 */
export async function findSourceByDedupeKey(notebookId, sourceType, dedupeKey) {
  if (!dedupeKey) return null;
  const { rows } = await pool.query(
    `SELECT * FROM documents
     WHERE notebook_id = $1 AND source_type = $2 AND dedupe_key = $3
     ORDER BY created_at DESC
     LIMIT 1`,
    [notebookId, sourceType, dedupeKey]
  );
  return mapSource(rows[0]);
}

export async function updateSource(id, patch) {
  const existing = await getSource(id);
  if (!existing) return null;

  const sets = ["updated_at = now()"];
  const values = [id];
  let i = 2;

  for (const [key, column] of Object.entries(SOURCE_PATCH_COLUMNS)) {
    if (Object.prototype.hasOwnProperty.call(patch, key)) {
      sets.push(`${column} = $${i}`);
      values.push(patch[key] ?? null);
      i += 1;
    }
  }

  if (sets.length === 1) return existing;

  const { rows } = await pool.query(
    `UPDATE documents SET ${sets.join(", ")} WHERE id = $1 RETURNING *`,
    values
  );
  return mapSource(rows[0]);
}

export async function listSources(notebookId) {
  const { rows } = await pool.query(
    `SELECT * FROM documents
     WHERE notebook_id = $1
     ORDER BY created_at DESC`,
    [notebookId]
  );
  return rows.map(mapSource);
}

export async function deleteSource(id, notebookId) {
  await pool.query(
    `DELETE FROM documents WHERE id = $1 AND notebook_id = $2`,
    [id, notebookId]
  );
}
