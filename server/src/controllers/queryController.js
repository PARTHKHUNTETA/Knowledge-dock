import * as store from "../store.js";
import { streamAnswerQuery, streamSummarizeSource } from "../retriever.js";

function sseSend(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

// --- POST /notebooks/:notebookId/query : run the RAG pipeline (or single-
// source summarize, when `sourceId` is given) and stream the answer back as
// Server-Sent Events instead of enqueuing a job to poll. ---
export async function streamQuery(req, res) {
  const query = req.body?.query;
  if (typeof query !== "string" || query.trim().length === 0) {
    return res
      .status(400)
      .json({ error: "Body must include a non-empty 'query' string" });
  }

  const notebookId = req.params.notebookId;
  const notebook = await store.getNotebook(notebookId);
  if (!notebook) {
    return res.status(404).json({ error: "Notebook not found" });
  }

  const sourceId = req.body?.sourceId;
  if (sourceId != null) {
    const source = await store.getSource(sourceId);
    if (!source || source.notebookId !== notebookId) {
      return res.status(404).json({ error: "Source not found" });
    }
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  // Aborts the in-flight OpenAI stream if the client disconnects (nav away,
  // closed tab) instead of paying for tokens nobody will read.
  const controller = new AbortController();
  req.on("close", () => controller.abort());

  const trimmedQuery = query.trim();

  try {
    sseSend(res, "status", { stage: "retrieving" });

    const onSources = (sources) => sseSend(res, "sources", sources);
    const onToken = (text) => sseSend(res, "token", { text });

    const result = sourceId
      ? await (async () => {
          console.log(`📄 Summarize (streamed): source ${sourceId}`);
          onSources([]);
          sseSend(res, "status", { stage: "generating" });
          return streamSummarizeSource(notebookId, sourceId, {
            onToken,
            signal: controller.signal,
          });
        })()
      : await (async () => {
          console.log(`🔎 Query (streamed): ${JSON.stringify(trimmedQuery)}`);
          return streamAnswerQuery(trimmedQuery, notebookId, {
            onSources: (sources) => {
              onSources(sources);
              sseSend(res, "status", { stage: "generating" });
            },
            onToken,
            signal: controller.signal,
          });
        })();

    console.log(`   → answered using ${result.sources?.length ?? 0} chunk(s)`);
    sseSend(res, "done", { answer: result.answer });
  } catch (err) {
    if (controller.signal.aborted) {
      // Client already gone — nothing to send.
      return res.end();
    }
    console.error("Query stream failed:", err);
    sseSend(res, "error", { message: err.message || "Query failed" });
  } finally {
    res.end();
  }
}
