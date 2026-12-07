import { Router } from "express";
import { col } from "../config/db.js";
import { verifyToken, verifyAdmin } from "../middleware/auth.js";
import { asyncHandler, toObjectId } from "../utils/helpers.js";

const router = Router();
router.use(verifyToken, verifyAdmin);

router.get("/stats", asyncHandler(async (req, res) => {
  const [totalUsers, totalTutors, totalStudents, pendingTuitions, approvedTuitions, rev] = await Promise.all([
    col.users().countDocuments(),
    col.users().countDocuments({ role: "tutor" }),
    col.users().countDocuments({ role: "student" }),
    col.tuitions().countDocuments({ approvalStatus: "pending" }),
    col.tuitions().countDocuments({ approvalStatus: "approved" }),
    col.payments().aggregate([{ $group: { _id: null, total: { $sum: "$amount" } } }]).toArray(),
  ]);
  res.json({ totalUsers, totalTutors, totalStudents, pendingTuitions, approvedTuitions, totalRevenue: rev[0]?.total || 0 });
}));

router.get("/users", asyncHandler(async (req, res) => {
  res.json(await col.users().find({}, { projection: { bookmarks: 0 } }).sort({ createdAt: -1 }).toArray());
}));

router.patch("/users/:id/role", asyncHandler(async (req, res) => {
  const _id = toObjectId(req.params.id);
  const { role } = req.body;
  if (!_id || !["student", "tutor", "admin"].includes(role))
    return res.status(400).json({ message: "Invalid role" });
  if (String(_id) === String(req.user._id))
    return res.status(400).json({ message: "You cannot change your own role" });
  await col.users().updateOne({ _id }, { $set: { role } });
  res.json({ message: "Role updated" });
}));

router.get("/tuitions", asyncHandler(async (req, res) => {
  res.json(await col.tuitions().find({}).sort({ createdAt: -1 }).toArray());
}));

router.patch("/tuitions/:id/status", asyncHandler(async (req, res) => {
  const _id = toObjectId(req.params.id);
  const { status } = req.body;
  if (!_id || !["approved", "rejected"].includes(status))
    return res.status(400).json({ message: "Status must be approved or rejected" });
  await col.tuitions().updateOne({ _id }, { $set: { approvalStatus: status } });
  res.json({ message: `Tuition ${status}` });
}));

router.get("/transactions", asyncHandler(async (req, res) => {
  res.json(await col.payments().find({}).sort({ paidAt: -1 }).toArray());
}));

export default router;