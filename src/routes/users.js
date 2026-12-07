import { Router } from "express";
import { col } from "../config/db.js";
import { verifyToken, verifyStudent } from "../middleware/auth.js";
import { asyncHandler, toObjectId } from "../utils/helpers.js";

const router = Router();
const FREE_BOOKMARKS = 5;

router.get("/me", verifyToken, asyncHandler(async (req, res) => {
  const user = await col.users().findOne({ _id: req.user._id });
  res.json(user);
}));

router.put("/me", verifyToken, asyncHandler(async (req, res) => {
  const { name, phone, bio, image } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ message: "Name is required" });
  const set = { name: name.trim(), phone: phone || "", bio: bio || "", updatedAt: new Date() };
  if (image) set.image = image;
  await col.users().updateOne({ _id: req.user._id }, { $set: set });
  if (req.user.role === "tutor")
    await col.tuitions().updateMany({ tutorEmail: req.user.email }, { $set: { tutorName: set.name } });
  res.json({ message: "Profile updated", ...set });
}));

// ---- Bookmarks (Optional #3) ----
router.get("/bookmarks", verifyToken, verifyStudent, asyncHandler(async (req, res) => {
  const user = await col.users().findOne({ _id: req.user._id });
  const ids = (user.bookmarks || []).map(toObjectId).filter(Boolean);
  const items = ids.length ? await col.tuitions().find({ _id: { $in: ids } }).toArray() : [];
  res.json({ ids: user.bookmarks || [], items });
}));

router.post("/bookmarks/:tuitionId", verifyToken, verifyStudent, asyncHandler(async (req, res) => {
  const { tuitionId } = req.params;
  if (!toObjectId(tuitionId)) return res.status(400).json({ message: "Invalid id" });
  const user = await col.users().findOne({ _id: req.user._id });
  const list = user.bookmarks || [];

  if (list.includes(tuitionId)) {
    await col.users().updateOne({ _id: user._id }, { $pull: { bookmarks: tuitionId } });
    return res.json({ bookmarked: false });
  }
  if (user.plan !== "pro" && list.length >= FREE_BOOKMARKS)
    return res.status(403).json({ message: `Free plan allows only ${FREE_BOOKMARKS} bookmarks. Upgrade to Pro.` });
  await col.users().updateOne({ _id: user._id }, { $addToSet: { bookmarks: tuitionId } });
  res.json({ bookmarked: true });
}));

export default router;