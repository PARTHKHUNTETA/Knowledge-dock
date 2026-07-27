import express from "express";
import cors from "cors";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { config } from "./config.js";
import { migrate } from "./db.js";
import { indexingQueue as indexingJob } from "./queue.js";
import { errorHandler } from "./middleware/errorHandler.js";
import indexRoutes from "./routes/indexRoutes.js";
import notebookRoutes from "./routes/notebookRoutes.js";
import pdfPageRoutes from "./routes/pdfPageRoutes.js";
import { uploadDir } from "./middleware/upload.js";

await migrate();

const app = express();
const PORT = config.port;

app.disable("x-powered-by");
// CLIENT_ORIGIN accepts a comma-separated list (e.g. your Vercel production
// URL plus preview URLs). Without it, allow any localhost port so a Vite
// dev server that falls back to :5174 still passes preflight.
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN
      ? process.env.CLIENT_ORIGIN.split(",").map((o) => o.trim())
      : [/^http:\/\/(localhost|127\.0\.0\.1):\d+$/],
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues");

createBullBoard({
  queues: [new BullMQAdapter(indexingJob)],
  serverAdapter,
});

app.use("/admin/queues", serverAdapter.getRouter());

app.get("/health", (_req, res) => res.json({ status: "ok" }));

// Serves originally-uploaded files back for citations that point at a real
// page (e.g. a PDF opened at #page=N) instead of a reconstructed excerpt.
// Filenames are random UUIDs assigned at upload time, so this is effectively
// unguessable — consistent with the rest of the app having no auth yet.
app.use("/files", express.static(uploadDir));

// A single cited page rendered as an image, isolated from the rest of the
// document — see server/src/pdfPageRenderer.js.
app.use("/pdf-pages", pdfPageRoutes);

app.use("/index", indexRoutes);
app.use("/notebooks", notebookRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Bull Board: http://localhost:${PORT}/admin/queues`);
});
