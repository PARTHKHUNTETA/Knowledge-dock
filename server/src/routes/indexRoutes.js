import { Router } from "express";
import { getIndexJob } from "../controllers/indexController.js";

const router = Router();

// Job-id polling stays flat/unscoped — BullMQ job ids are already globally
// unique, and the client learns the jobId from the notebook-scoped create
// call under /notebooks/:notebookId/sources*.
router.get("/:jobId", getIndexJob);

export default router;
