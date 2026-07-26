import { Router } from "express";
import { createQueryJob, getQueryJob } from "../controllers/queryController.js";

const router = Router();

router.post("/", createQueryJob);
router.get("/:id", getQueryJob);

export default router;
