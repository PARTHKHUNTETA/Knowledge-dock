import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { supportedFileTypes,supportedTranscriptTypes,supportedTranscriptExtensions } from "../constants/utils.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const uploadDir = path.join(__dirname, "..", "..", "uploads");

fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${crypto.randomUUID()}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
  fileFilter: (_req, file, cb) => {
    if (supportedFileTypes.includes(file.mimetype)) {
      return cb(null, true);
    }
    cb(new Error("Unsupported file type"));
  },
});

export const uploadTranscript = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // subtitles are small; optional tighter limit
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeOk = supportedTranscriptTypes.includes(file.mimetype);
    const extOk = supportedTranscriptExtensions.includes(ext);
    if (extOk && mimeOk) {
      return cb(null, true);
    }
    // Prefer extension as source of truth when MIME is unreliable:
    if (extOk) {
      return cb(null, true);
    }
    cb(new Error("Unsupported transcript type — upload a .vtt or .srt file"));
  },
});
