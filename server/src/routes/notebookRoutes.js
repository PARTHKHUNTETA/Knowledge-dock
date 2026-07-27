import { Router } from "express";
import { upload, uploadTranscript } from "../middleware/upload.js";
import {
  createIndexJob,
  createIndexJobFromYoutube,
  createIndexJobFromWeb,
  createIndexJobFromTranscript,
} from "../controllers/indexController.js";
import { streamQuery } from "../controllers/queryController.js";
import {
  createNotebook,
  listNotebooksHandler,
  getNotebookHandler,
  renameNotebookHandler,
  deleteNotebookHandler,
  listSourcesHandler,
  deleteSourceHandler,
} from "../controllers/notebookController.js";

const router = Router();

router.post("/", createNotebook);
router.get("/", listNotebooksHandler);
router.get("/:notebookId", getNotebookHandler);
router.patch("/:notebookId", renameNotebookHandler);
router.delete("/:notebookId", deleteNotebookHandler);

router.get("/:notebookId/sources", listSourcesHandler);
router.delete("/:notebookId/sources/:sourceId", deleteSourceHandler);
router.post("/:notebookId/sources", upload.single("file"), createIndexJob);
router.post("/:notebookId/sources/youtube", createIndexJobFromYoutube);
router.post("/:notebookId/sources/web", createIndexJobFromWeb);
router.post(
  "/:notebookId/sources/transcript",
  uploadTranscript.single("file"),
  createIndexJobFromTranscript
);

router.post("/:notebookId/query", streamQuery);

export default router;
