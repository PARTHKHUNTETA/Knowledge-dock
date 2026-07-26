# KnowledgeDock

A RAG (Retrieval-Augmented Generation) workspace. Drop in documents, web articles, YouTube videos or caption files, and ask questions across all of them — answers come back grounded in the indexed material with inline citations back to the exact chunk they came from.

Ingestion and querying both run as background jobs, so large PDFs and long transcripts index with a real progress bar instead of a hung request.

---

## What it does

**Ingest** — Upload a file or paste a URL. The server extracts text, splits it into overlapping chunks, embeds them with OpenAI, and upserts them into Qdrant.

| Source | Endpoint | Notes |
| --- | --- | --- |
| Documents | `POST /index` | PDF, DOCX, DOC, XLSX, PPTX, RTF, EPUB, TXT, MD, CSV, JSON (25 MB cap) |
| Web page | `POST /index/web` | Scraped with Cheerio |
| YouTube | `POST /index/youtube` | Timed transcript → chunks keep timestamps and deep-link back to the video |
| Captions | `POST /index/transcript` | `.vtt` / `.srt`, optional video URL for watch links (5 MB cap) |

**Query** — `POST /query` runs a multi-stage retrieval pipeline rather than a single vector search:

1. **Query expansion** — one structured-output call produces a *step-back* question (the broader concept behind the query), a *rewritten* query (typos fixed, keyword-rich, self-contained), and 3 *sub-queries* covering distinct facets.
2. **HyDE** — the model writes a hypothetical source passage answering the question; embedding that answer often lands closer to the real chunks than embedding the bare question does.
3. **Cross-lingual expansion** — the corpus is sampled to detect which scripts it's actually written in. If the corpus is (say) Devanagari and the question is English, the rewritten query, sub-queries, and a HyDE passage are also generated *in that language*, so the search vectors land in the same region of embedding space as the documents.
4. **Search + fusion** — every variant is embedded in one batched call and searched in parallel against Qdrant, then the ranked lists are merged with **Reciprocal Rank Fusion**. Chunks that rank well across multiple variants bubble to the top.
5. **Diversity cap** — the final `K` chunks are selected with a per-source limit so one dominant document can't crowd out every other relevant source.
6. **Grounded answer** — the chat model answers using *only* the retrieved context and cites passages by number (`[3]`), which the UI renders as clickable citation pills.

Every stage degrades gracefully: a failed rewrite falls back to the original query, a failed variant search drops that list, and a failed answer generation falls back to returning raw excerpts.

---

## Architecture

```
client (React + Vite)          server (Express)              workers (BullMQ)
  ├─ Landing                     ├─ POST /index/*   ──enqueue──▶ indexing worker
  └─ Workspace                   ├─ POST /query     ──enqueue──▶ query worker
       ├─ Sidebar / sources      ├─ GET  /index/:id  ◀──poll         │
       ├─ StudyView / answers    ├─ GET  /query/:id  ◀──poll         │
       └─ ProcessingTray         └─ /admin/queues (Bull Board)       │
                                                                     ▼
                                                     extract → chunk → embed (OpenAI)
                                                                     │
                                            Redis (queues) ◀────┬────▶ Qdrant (vectors)
```

The HTTP layer never does real work — it validates, enqueues, and returns `202` with a job id. The client polls `GET /index/:jobId` or `GET /query/:id` until the job settles.

### Stack

- **Client** — React 18, Vite, React Router, Tailwind CSS, lucide-react, react-markdown
- **Server** — Express 4, Multer, BullMQ
- **Vector store** — Qdrant (cosine)
- **Queue backing store** — Redis 7
- **Models** — OpenAI embeddings (`text-embedding-3-small`, 1536-dim) + chat completions

### Layout

```
server/
  src/
    index.js            Express app, routes, Bull Board
    worker.js           BullMQ workers (indexing + query)
    queue.js            Queue definitions and enqueue helpers
    config.js           Env-driven config, queue names
    indexer.js          Chunking + embed + upsert pipelines
    retriever.js        Query expansion, HyDE, RRF, answer generation
    qdrant.js           Qdrant client, collection bootstrap
    openai.js           Embedding + chat client, batched embeds
    extractors/         Per-format text extraction (pdf, docx, xlsx, epub, web, youtube, srt, …)
    controllers/        Request validation + job enqueue/poll
    routes/             /index and /query routers
    middleware/         Multer upload config, error handler
  docker-compose.yml    Qdrant + Redis + RedisInsight

client/
  src/
    pages/              Landing, Workspace
    components/         Sidebar, StudyView, ChatInput, ProcessingTray, Modal, common
    api/                Thin fetch wrappers per endpoint
    utils/              Job polling, source-type constants, study actions
```

---

## Getting started

### Prerequisites

- Node.js 18+
- Docker (for Qdrant and Redis)
- An OpenAI API key

### 1. Start the infrastructure

```bash
cd server
npm run services:up      # docker compose up -d
```

This brings up Qdrant (`:6333`), Redis (`:6379`), and RedisInsight (`:5540`).

### 2. Configure the server

```bash
cd server
cp .env.template .env
```

Every value is pre-filled with a working default except one — set `OPENAI_API_KEY`. See [server/.env.template](server/.env.template) for what each setting does.

| Variable | Default | Notes |
| --- | --- | --- |
| `OPENAI_API_KEY` | — | **Required** |
| `PORT` | `8000` | Must match the client's `VITE_API_URL` |
| `CLIENT_ORIGIN` | any localhost port | Comma-separated allowed origins |
| `REDIS_HOST` / `REDIS_PORT` | `127.0.0.1` / `6379` | Matches `docker-compose.yml` |
| `QDRANT_URL` / `QDRANT_COLLECTION` | `http://127.0.0.1:6333` / `documents` | Matches `docker-compose.yml` |
| `EMBEDDING_MODEL` / `EMBEDDING_DIMENSIONS` | `text-embedding-3-small` / `1536` | Dimensions must match the model |
| `CHAT_MODEL` | `gpt-4o` | Query expansion, HyDE, final answer |
| `CHUNK_SIZE` / `CHUNK_OVERLAP` | `800` / `200` | Characters |
| `RETRIEVAL_TOP_K` | `20` | Candidates per query variant |
| `RRF_K` | `40` | Reciprocal Rank Fusion constant |
| `RETRIEVAL_FINAL_K` | `10` | Chunks kept after fusion |
| `RETRIEVAL_MAX_PER_SOURCE` | `4` | Per-source cap in the final set |
| `RETRIEVAL_MIN_SCORE` | `0.3` | Cosine similarity floor |

> The Qdrant collection is created automatically on first index. If you change `EMBEDDING_MODEL`/`EMBEDDING_DIMENSIONS` afterwards, use a fresh `QDRANT_COLLECTION` — the vector size is fixed at creation.

### 3. Run the server and worker

Two processes, two terminals:

```bash
cd server
npm install
npm run dev        # Express API on :8000
```

```bash
cd server
npm run worker     # BullMQ indexing + query workers
```

Nothing gets indexed and no query is answered without the worker running.

### 4. Run the client

```bash
cd client
cp .env.template .env    # VITE_API_URL — point it at the server's PORT
npm install
npm run dev              # Vite on :5173
```

Open http://localhost:5173.

---

## Useful endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness check |
| `POST` | `/index` | Upload a document (multipart, field `file`) |
| `POST` | `/index/web` | `{ "url": "https://…" }` |
| `POST` | `/index/youtube` | `{ "url": "https://youtube.com/watch?v=…" }` |
| `POST` | `/index/transcript` | Multipart `file` (.vtt/.srt) + optional `url` |
| `GET` | `/index/:jobId` | Job state, `progress` (0–100), result or error |
| `POST` | `/query` | `{ "query": "…" }` → `202` with a job id |
| `GET` | `/query/:id` | Answer, sources with citation numbers, and the expanded queries used |
| `GET` | `/admin/queues` | Bull Board dashboard for both queues |

A completed query returns the answer plus, for each source chunk, its `citation` number, `source`, `sourceType`, `score`, `rrfScore`, `matchedBy` (which query variants surfaced it), and — for timed sources — `startSec` and a `watchUrl` that deep-links into the video.

---

## Scripts

**server**

| Script | Does |
| --- | --- |
| `npm run dev` | Express API with nodemon |
| `npm start` | Express API |
| `npm run worker` | BullMQ workers |
| `npm run services:up` / `services:down` | Docker Compose up/down |

**client**

| Script | Does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Serve the build |

---

## Notes and current limitations

- Sources live in client state only — there's no persistence layer for the source list, so a refresh clears the sidebar (the vectors stay in Qdrant).
- There's no delete-source or clear-collection endpoint yet; re-indexing the same file adds duplicate chunks.
- No auth — the API is intended for local use as-is.
- Legacy `.xls` and `.ppt` are rejected with a message to re-save as `.xlsx`/`.pptx`; there's no reliable pure-JS extractor for them.
- Uploaded files are kept on disk under `server/uploads/` after indexing.
