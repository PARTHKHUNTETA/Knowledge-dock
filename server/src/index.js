import express from "express";
import cors from "cors";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { indexingQueue as indexingJob, queryQueue as queryJob } from "./queue.js";
import { errorHandler } from "./middleware/errorHandler.js";
import indexRoutes from "./routes/indexRoutes.js";
import queryRoutes from "./routes/queryRoutes.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.disable("x-powered-by");
// CLIENT_ORIGIN accepts a comma-separated list. Without it, allow any localhost
// port so a Vite dev server that falls back to :5174 (because :5173 was taken)
// still passes preflight instead of failing the JSON routes with a CORS error.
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
  queues: [new BullMQAdapter(indexingJob), new BullMQAdapter(queryJob)],
  serverAdapter,
});

app.use("/admin/queues", serverAdapter.getRouter());

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.use("/index", indexRoutes);
app.use("/query", queryRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Bull Board: http://localhost:${PORT}/admin/queues`);
});
