import { Router } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { verifyToken } from "../middleware/auth.js";
import { asyncHandler } from "../utils/helpers.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith("image/") ? cb(null, true) : cb(new Error("Only image files are allowed")),
});

router.post("/", verifyToken, upload.single("image"), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "No image file provided" });
  const body = new URLSearchParams({ image: req.file.buffer.toString("base64") });
  const r = await fetch(`https://api.imgbb.com/1/upload?key=${env.IMGBB_API_KEY}`, { method: "POST", body });
  const data = await r.json();
  if (!r.ok || !data.success) return res.status(502).json({ message: "ImgBB upload failed" });
  res.json({ url: data.data.url });
}));

export default router;