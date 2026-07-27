import { Router } from "express";
import { getPdfPage } from "../controllers/pdfPageController.js";

const router = Router();

router.get("/:filename/:pageNumber", getPdfPage);

export default router;
