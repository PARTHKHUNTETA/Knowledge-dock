import { Router } from "express";
import { upload,uploadTranscript } from "../middleware/upload.js";
import {
  createIndexJob,
  getIndexJob,
  createIndexJobFromYoutube,
  createIndexJobFromWeb,
  createIndexJobFromTranscript,
} from "../controllers/indexController.js";

const router = Router();

router.post("/", upload.single("file"), createIndexJob);
router.post("/youtube", createIndexJobFromYoutube);
router.post("/web", createIndexJobFromWeb);
router.post("/transcript", uploadTranscript.single("file"), createIndexJobFromTranscript);
router.get("/:jobId", getIndexJob);

export default router;
