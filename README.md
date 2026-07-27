<div align="center">

<img src="docs/images/landing.png" alt="KnowledgeDock — ask your sources, get answers you can cite" width="880" />

### Drop in documents, web pages, YouTube videos, or captions. Ask questions across all of them. Every answer cites the exact passage it came from.

[![Node](https://img.shields.io/badge/Node-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com)
[![Qdrant](https://img.shields.io/badge/Qdrant-vector%20store-DC244C?logo=qdrant&logoColor=white)](https://qdrant.tech)
[![Redis](https://img.shields.io/badge/Redis-BullMQ%20queue-DC382D?logo=redis&logoColor=white)](https://redis.io)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![OpenAI](https://img.shields.io/badge/OpenAI-embeddings%20%2B%20chat-412991?logo=openai&logoColor=white)](https://platform.openai.com)

</div>

---

KnowledgeDock is a **RAG (Retrieval-Augmented Generation) workspace**, organized into notebooks. Each notebook holds its own sources — PDFs, DOCX/XLSX/PPTX, web pages, YouTube videos, `.vtt`/`.srt` captions, or pasted notes — and answers questions using *only* what you put in it, with inline citations back to the exact chunk (and, for PDFs, the exact rendered page) the answer came from.

Ingestion runs as a background job, so a 300-page PDF or a whole YouTube playlist indexes with a real progress bar instead of a hung request. Querying runs synchronously and streams the answer back token-by-token over Server-Sent Events, so the wait for a multi-stage retrieval pipeline still feels instant.

## Contents

- [What it does](#what-it-does)
- [See it in action](#see-it-in-action)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Deploy](#deploy-vercel-frontend--docker-backend)
- [Useful endpoints](#useful-endpoints)
- [Scripts](#scripts)

---

## What it does

**Notebooks** — Every source lives inside a notebook (`POST /notebooks`). Notebooks, their sources, and indexing status are persisted in Postgres; the underlying chunk vectors live in Qdrant. Deleting a notebook or a single source cleans up both. Re-adding the same file or URL to a notebook replaces the existing source in place (same id, old vectors cleared first) instead of indexing a duplicate alongside it.

**Ingest** — Upload a file or paste a URL. The server extracts text, splits it into overlapping chunks, embeds them with OpenAI, and upserts them into Qdrant.

| Source | Endpoint | Notes |
| --- | --- | --- |
| Documents | `POST /notebooks/:id/sources` | PDF, DOCX, DOC, XLSX, PPTX, RTF, EPUB, TXT, MD, CSV, JSON (25 MB cap) |
| Web page | `POST /notebooks/:id/sources/web` | Scraped with Cheerio |
| YouTube | `POST /notebooks/:id/sources/youtube` | Single video, or playlist (`?list=…`) → one source/job per video (needs `YOUTUBE_API_KEY`) |
| Captions | `POST /notebooks/:id/sources/transcript` | `.vtt` / `.srt`, optional video URL for watch links (5 MB cap) |

**Query** — `POST /notebooks/:id/query` runs a multi-stage retrieval pipeline rather than a single vector search, then streams the answer back as it's generated:

1. **Query expansion** — one structured-output call produces a *step-back* question (the broader concept behind the query), a *rewritten* query (typos fixed, keyword-rich, self-contained), and 3 *sub-queries* covering distinct facets.
2. **HyDE** — the model writes a hypothetical source passage answering the question; embedding that answer often lands closer to the real chunks than embedding the bare question does.
3. **Cross-lingual expansion** — the corpus is sampled to detect which scripts it's actually written in. If the corpus is (say) Devanagari and the question is English, the rewritten query, sub-queries, and a HyDE passage are also generated *in that language*, so the search vectors land in the same region of embedding space as the documents.
4. **Search + fusion** — every variant is embedded in one batched call and searched in parallel against Qdrant, then the ranked lists are merged with **Reciprocal Rank Fusion**. Chunks that rank well across multiple variants bubble to the top.
5. **Diversity cap** — the final `K` chunks are selected with a per-source limit so one dominant document can't crowd out every other relevant source.
6. **Grounded, streamed answer** — the chat model answers using *only* the retrieved context and cites passages by number (`[3]`), which the UI renders as clickable citation pills. The completion streams over Server-Sent Events, so tokens appear in the UI as the model generates them.

Every stage degrades gracefully: a failed rewrite falls back to the original query, a failed variant search drops that list, and a failed answer generation falls back to streaming raw excerpts instead of a generated answer.

**Cited passages, not just links** — clicking a citation pill opens the exact passage in a side panel. For PDFs, the server renders the *actual cited page* to an image on the fly (`server/src/pdfPageRenderer.js`) so you see the real layout, not a reconstructed excerpt; for YouTube it jumps an embedded player to the cited timestamp; for web pages it links back to the source with the matched text highlighted.

---

## See it in action

<table>
<tr>
<td width="50%">

**Ask a question, get a grounded, cited answer**
<img src="docs/images/workspace-answer.png" alt="Workspace: an answer with numbered citation pills and a sources list" />

</td>
<td width="50%">

**Click a citation to see the real passage it came from**
<img src="docs/images/source-viewer.png" alt="Source viewer panel showing the exact cited passage from a web source" />

</td>
</tr>
<tr>
<td width="50%">

**Every notebook starts from an empty, ready-to-ask state**
<img src="docs/images/workspace-empty.png" alt="A fresh notebook with one indexed source and study action shortcuts" />

</td>
<td width="50%">

**Study actions beyond plain Q&A**
<br/><br/>

`Summarize all sources` · `Make 10 flashcards` · `Where do sources disagree?` — one-click prompts that run the same grounded pipeline over the whole notebook instead of a single question.

</td>
</tr>
</table>

*(Screenshots above are from a live local run — the notebook was seeded with the [Retrieval-augmented generation Wikipedia article](https://en.wikipedia.org/wiki/Retrieval-augmented_generation) as its only source.)*

---

## Architecture

```mermaid
flowchart LR
    subgraph Client["client — React 18 + Vite"]
        Landing["Landing"]
        NBList["Notebook list"]
        Workspace["Workspace\n(Sidebar · StudyView · SourceViewer)"]
    end

    subgraph API["server — Express 4"]
        Ingest["POST /notebooks/:id/sources/*\n(validate, enqueue)"]
        Query["POST /notebooks/:id/query\n(SSE, answered inline)"]
        PdfPages["GET /pdf-pages/:file/:page\n(render cited page → PNG)"]
        BullBoard["/admin/queues\n(Bull Board)"]
    end

    subgraph Worker["indexing worker — BullMQ"]
        Extract["extract\n(pdf · docx · xlsx · pptx · epub ·\nweb · youtube · srt …)"]
        Chunk["chunk + embed"]
        Upsert["upsert vectors"]
    end

    subgraph Retrieval["retriever.js — query-time pipeline"]
        Expand["expand + HyDE +\ncross-lingual variants"]
        Fuse["search all variants\n→ Reciprocal Rank Fusion\n→ diversity cap"]
        Answer["grounded, streamed\nanswer + citations"]
    end

    Postgres[("Postgres\nnotebooks · documents")]
    Redis[("Redis\nBullMQ backing store")]
    Qdrant[("Qdrant\nchunk vectors")]
    OpenAI(("OpenAI\nembeddings + chat"))

    Workspace -->|upload / paste URL| Ingest
    NBList -->|CRUD| API
    Ingest -->|enqueue job| Redis
    Workspace -->|poll GET /index/:jobId| Ingest
    Redis --> Extract --> Chunk --> OpenAI
    Chunk --> Upsert --> Qdrant
    Ingest -. persist source row .-> Postgres

    Workspace -->|ask a question| Query
    Query --> Expand --> OpenAI
    Expand --> Fuse --> Qdrant
    Fuse --> Answer --> OpenAI
    Answer -->|tokens over SSE| Workspace
    Query -. read notebook + sources .-> Postgres

    Workspace -->|click a citation| PdfPages
    PdfPages --> Workspace
```

Indexing is the slow, long-running part (large PDFs, whole playlists), so it stays queued: the HTTP layer validates, enqueues, and returns `202` with a job id, and the client polls `GET /index/:jobId` until it settles. Querying doesn't need that — retrieval is a handful of seconds of LLM/vector-search calls, and the point of streaming is to make that wait feel instant. `POST /notebooks/:notebookId/query` runs the whole RAG pipeline in the request itself and streams the answer back over Server-Sent Events as tokens are generated.

Notebooks and document metadata (title, status, error, chunk count) live in **Postgres** — that's the system of record for "what sources does this notebook have and are they done indexing." **Redis** exists purely as BullMQ's backing store for the indexing queue; nothing about a notebook's state is read from Redis. **Qdrant** holds only the embedded chunks, tagged with `notebookId`/`sourceId` payload fields so a notebook or source delete can remove exactly its vectors.

### Stack

- **Client** — React 18, Vite, React Router, Tailwind CSS, lucide-react, react-markdown
- **Server** — Express 4, Multer, BullMQ, `@napi-rs/canvas` + `pdfjs-dist` (PDF page rendering)
- **Entity store** — Postgres 16 (notebooks, documents/sources)
- **Vector store** — Qdrant (cosine)
- **Queue backing store** — Redis 7
- **Models** — OpenAI embeddings (`text-embedding-3-small`, 1536-dim) + chat completions (`gpt-4o` by default)

### Layout

```
server/
  src/
    index.js            Express app, routes, Bull Board, migrate-on-boot
    worker.js            BullMQ indexing worker
    queue.js              Indexing queue definition + enqueue helper
    config.js             Env-driven config, queue name
    indexer.js            Chunking + embed + upsert pipelines
    retriever.js           Query expansion, HyDE, RRF, streamed answer generation
    qdrant.js              Qdrant client, collection bootstrap, per-notebook/source delete
    openai.js              Embedding + chat client, batched embeds
    pdfPageRenderer.js      Renders one cited PDF page to a PNG on demand
    extractors/             Per-format text extraction (pdf, docx, xlsx, epub, web, youtube, srt, …)
    controllers/            Request validation, job enqueue/poll, notebook/source CRUD, SSE query streaming
    routes/                  /index, /notebooks, /pdf-pages routers
    middleware/              Multer upload config, error handler
    db.js / store.js         Postgres pool, notebook/source persistence
    migrations/              SQL schema, applied automatically on boot
  docker-compose.yml       Postgres + Qdrant + Redis (+ optional `api` profile)

client/
  src/
    pages/               Landing, NotebookList, Workspace
    components/          Sidebar, StudyView, SourceViewer, ChatInput, ProcessingTray, Modal, Landing/*, common/
    api/                 Thin fetch wrappers per endpoint (queryApi streams SSE)
    utils/               Indexing-job polling, source-type constants
```

---

## Getting started

### Prerequisites

- Node.js 18+
- Docker (for Postgres, Qdrant, and Redis)
- An OpenAI API key

### 1. Start the infrastructure

```bash
cd server
npm run services:up      # docker compose up -d
```

This brings up Postgres (`:5432`), Qdrant (`:6333`), Redis (`:6379`), and RedisInsight (`:5540`).

### 2. Configure the server

```bash
cd server
cp .env.template .env
```

Every value is pre-filled with a working default except one — set `OPENAI_API_KEY`. See [server/.env.template](server/.env.template) for what each setting does.

| Variable | Default | Notes |
| --- | --- | --- |
| `OPENAI_API_KEY` | — | **Required** |
| `PORT` | `8000` | Must match the client's `VITE_API_URL` locally |
| `CLIENT_ORIGIN` | any localhost port | Comma-separated allowed origins (set to Vercel URL in prod) |
| `DATABASE_URL` | local Docker Postgres | Notebook/document metadata; Railway → the Postgres plugin's connection string |
| `DEFAULT_USER_EMAIL` / `DEFAULT_USER_NAME` | `local@knowledgedock.local` / `Local User` | Seeded single user notebooks attach to — there's no auth yet |
| `REDIS_URL` | — | Optional; overrides host/port when set |
| `REDIS_HOST` / `REDIS_PORT` | `127.0.0.1` / `6379` | Docker Compose Redis (use hostname `redis` inside Compose) |
| `QDRANT_URL` / `QDRANT_COLLECTION` | `http://127.0.0.1:6333` / `documents` | Docker Qdrant (`http://qdrant:6333` inside Compose) |
| `QDRANT_API_KEY` | — | Only if your self-hosted Qdrant enables auth |
| `EMBEDDING_MODEL` / `EMBEDDING_DIMENSIONS` | `text-embedding-3-small` / `1536` | Dimensions must match the model |
| `CHAT_MODEL` | `gpt-4o` | Query expansion, HyDE, final answer |
| `CHUNK_SIZE` / `CHUNK_OVERLAP` | `800` / `200` | Characters |
| `MIN_CHUNK_CHARS` | `40` | Chunks shorter than this are dropped before embedding (stray page numbers, headers) |
| `RETRIEVAL_TOP_K` | `20` | Candidates per query variant |
| `RRF_K` | `40` | Reciprocal Rank Fusion constant |
| `RETRIEVAL_FINAL_K` | `10` | Chunks kept after fusion |
| `RETRIEVAL_MAX_PER_SOURCE` | `4` | Per-source cap in the final set |
| `RETRIEVAL_MIN_SCORE` | `0.3` | Cosine similarity floor |

> The Postgres schema and the Qdrant collection are both created automatically on first boot. If you change `EMBEDDING_MODEL`/`EMBEDDING_DIMENSIONS` afterwards, use a fresh `QDRANT_COLLECTION` — the vector size is fixed at creation.

### 3. Run the server and worker

Two processes, two terminals:

```bash
cd server
npm install
npm run dev        # Express API on :8000 — applies Postgres migrations on boot
```

```bash
cd server
npm run worker     # BullMQ indexing worker
```

Nothing gets indexed and no query is answered without the worker running.

### 4. Run the client

```bash
cd client
cp .env.template .env    # VITE_API_URL — point it at the server's PORT
npm install
npm run dev              # Vite on :5173
```

Open http://localhost:5173, create a notebook, and add your first source.

---

## Deploy (Vercel frontend + Docker backend)

Postgres, Redis, and Qdrant stay on **Docker** (no managed Postgres / Redis / Qdrant Cloud required, though a managed Postgres works fine too — just point `DATABASE_URL` at it). The Express API + workers can run on the host or as a Compose service. The React app still deploys to Vercel.

### 1. Start Postgres + Redis + Qdrant (Docker)

```bash
cd server
cp .env.template .env   # set OPENAI_API_KEY
npm run services:up     # postgres :5432, qdrant :6333, redis :6379, redis-insight :5540
```

### 2. Run the API (pick one)

**Option A — on the host (good for Railway Node service or a VPS):**

On Railway: leave **Root Directory** empty (repo root), Dockerfile path `server/Dockerfile` (see root `railway.toml`). Do not set Root Directory to `server` — the image copies from `server/…` relative to the repo root.

```bash
cd server
npm install
npm run start:all       # API + workers; needs Docker Postgres/Redis/Qdrant reachable
```

Point env at Docker on the same machine:

| Variable | Value |
| --- | --- |
| `OPENAI_API_KEY` | your key |
| `DATABASE_URL` | `postgresql://knowledgedock:knowledgedock@127.0.0.1:5432/knowledgedock` |
| `REDIS_HOST` / `REDIS_PORT` | `127.0.0.1` / `6379` |
| `QDRANT_URL` | `http://127.0.0.1:6333` |
| `CLIENT_ORIGIN` | your Vercel URL(s), comma-separated |
| `QDRANT_COLLECTION` | `documents` |

**Option B — API also in Docker:**

```bash
cd server
docker compose --profile app up -d --build
```

Compose sets `DATABASE_URL`, `REDIS_HOST=redis`, and `QDRANT_URL=http://qdrant:6333` for the `api` service. Still set `OPENAI_API_KEY` and `CLIENT_ORIGIN` in `server/.env`.

Confirm `GET http://localhost:8000/health` → `{ "status": "ok" }`. Expose that port publicly (Railway domain, reverse proxy, etc.) for Vercel.

### 3. Frontend on Vercel

1. Import the repo with **Root Directory** = `client`.
2. Set `VITE_API_URL` to your public API URL (no trailing slash), e.g. `https://api.yourdomain.com`.
3. Deploy, then ensure the backend `CLIENT_ORIGIN` matches the Vercel URL.

### Local vs production

| | Local | Production |
| --- | --- | --- |
| Client | `VITE_API_URL=http://localhost:8000` | Vercel env → public API URL |
| API CORS | unset (localhost allowed) | `CLIENT_ORIGIN=https://….vercel.app` |
| Postgres / Redis / Qdrant | `npm run services:up` (Docker) | same Docker images, or a managed Postgres via `DATABASE_URL` |
| API process | `npm run dev` + `npm run worker` | `npm run start:all` or Compose `api` profile |

---

## Useful endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness check |
| `POST` | `/notebooks` | `{ "title": "…" }` → create a notebook |
| `GET` | `/notebooks` | List notebooks |
| `GET` | `/notebooks/:id` | Fetch a single notebook |
| `PATCH` | `/notebooks/:id` | Rename a notebook |
| `DELETE` | `/notebooks/:id` | Delete a notebook and its sources (Postgres row + Qdrant vectors) |
| `GET` | `/notebooks/:id/sources` | List a notebook's sources and their indexing status |
| `POST` | `/notebooks/:id/sources` | Upload a document (multipart, field `file`) → enqueues indexing; re-adding an identical file replaces its previous source |
| `POST` | `/notebooks/:id/sources/web` | `{ "url": "https://…" }` — re-adding the same URL replaces its previous source |
| `POST` | `/notebooks/:id/sources/youtube` | `{ "url": "https://youtube.com/watch?v=…" }` (video or playlist) |
| `POST` | `/notebooks/:id/sources/transcript` | Multipart `file` (.vtt/.srt) + optional `url` |
| `DELETE` | `/notebooks/:id/sources/:sourceId` | Remove a source (Postgres row + its Qdrant vectors) |
| `GET` | `/index/:jobId` | Indexing job state, `progress` (0–100), result or error |
| `POST` | `/notebooks/:id/query` | `{ "query": "…" }` (or `{ "sourceId": "…" }` to summarize one source) → **SSE stream**, not JSON |
| `GET` | `/pdf-pages/:filename/:pageNumber` | A single cited PDF page, rendered server-side to a PNG |
| `GET` | `/files/:filename` | The original uploaded file (used by "open full PDF" links) |
| `GET` | `/admin/queues` | Bull Board dashboard for the indexing queue |

`POST /notebooks/:id/query` responds with `Content-Type: text/event-stream` and emits, in order: a `status` event (`{ stage: "retrieving" }`, then `{ stage: "generating" }`), a `sources` event with the full citation list (`citation` number, `source`, `sourceType`, `score`, `rrfScore`, `matchedBy`, and — for timed sources — `startSec`/`watchUrl`, or — for PDFs — `pageNumber`/`pageImageUrl`), a `token` event per answer chunk as the model generates it, and finally a `done` event with the complete answer (or an `error` event on failure). The connection stays open until the answer finishes; closing it client-side aborts the underlying OpenAI request.

---

## Scripts

**server**

| Script | Does |
| --- | --- |
| `npm run dev` | Express API with nodemon (applies Postgres migrations on boot) |
| `npm start` | Express API only |
| `npm run start:all` | API + indexing worker (production / Docker) |
| `npm run worker` | BullMQ indexing worker only |
| `npm run migrate` | Apply Postgres migrations without starting the server |
| `npm run services:up` / `services:down` | Docker Compose Postgres + Redis + Qdrant (+ optional `api` profile) |

**client**

| Script | Does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Serve the build |

---
