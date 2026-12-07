import { Router } from "express";
import { col } from "../config/db.js";
import { verifyToken, verifyTutor, verifyStudent } from "../middleware/auth.js";
import { asyncHandler, toObjectId, escapeRegex, missingFields } from "../utils/helpers.js";

const router = Router();
const FREE_LIMIT = 2;
const FIELDS = ["title", "subject", "classLevel", "mode", "location", "monthlyFee", "daysPerWeek", "bannerImage", "description"];
const REQUIRED = ["title", "subject", "classLevel", "mode", "location", "monthlyFee", "daysPerWeek", "description"];
const publicFilter = { approvalStatus: "approved", isActive: true };

function clean(body) {
  const d = {};
  for (const k of FIELDS) if (body[k] !== undefined) d[k] = body[k];
  if (d.monthlyFee !== undefined) d.monthlyFee = Number(d.monthlyFee);
  if (d.daysPerWeek !== undefined) d.daysPerWeek = Number(d.daysPerWeek);
  return d;
}
function validate(d) {
  if (!["Online", "Offline"].includes(d.mode)) return "Mode must be Online or Offline";
  if (!(d.monthlyFee > 0)) return "Monthly fee must be greater than 0";
  if (!(d.daysPerWeek >= 1 && d.daysPerWeek <= 7)) return "Days per week must be 1-7";
  return null;
}

// ---------- PUBLIC ----------
// Challenge 1 + Optional pagination: server-side search, filter, skip/limit
router.get("/", asyncHandler(async (req, res) => {
  const { search = "", subject = "", classLevel = "", mode = "" } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 9, 1), 50);

  const filter = { ...publicFilter };
  if (search.trim()) {
    const r = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ title: r }, { subject: r }];
  }
  if (subject) filter.subject = subject;
  if (classLevel) filter.classLevel = classLevel;
  if (mode) filter.mode = mode;

  const [items, total] = await Promise.all([
    col.tuitions().find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    col.tuitions().countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, totalPages: Math.ceil(total / limit) });
}));

// 6 latest approved + active (home page)
router.get("/featured", asyncHandler(async (req, res) => {
  const items = await col.tuitions().find(publicFilter).sort({ createdAt: -1 }).limit(6).toArray();
  res.json(items);
}));

// dropdown options for filters
router.get("/meta/filters", asyncHandler(async (req, res) => {
  const [subjects, classLevels] = await Promise.all([
    col.tuitions().distinct("subject", publicFilter),
    col.tuitions().distinct("classLevel", publicFilter),
  ]);
  res.json({ subjects: subjects.sort(), classLevels: classLevels.sort() });
}));

// ---------- TUTOR ----------
router.get("/mine/list", verifyToken, verifyTutor, asyncHandler(async (req, res) => {
  const items = await col.tuitions().find({ tutorEmail: req.user.email }).sort({ createdAt: -1 }).toArray();
  res.json(items);
}));

router.post("/", verifyToken, verifyTutor, asyncHandler(async (req, res) => {
  const d = clean(req.body);
  const missing = missingFields(d, REQUIRED);
  if (missing.length) return res.status(400).json({ message: `Missing: ${missing.join(", ")}` });
  const err = validate(d);
  if (err) return res.status(400).json({ message: err });

  if (req.user.plan !== "pro") {
    const count = await col.tuitions().countDocuments({ tutorEmail: req.user.email });
    if (count >= FREE_LIMIT)
      return res.status(403).json({ message: `Free plan allows only ${FREE_LIMIT} tuition posts. Upgrade to Pro for unlimited posts.` });
  }

  const doc = {
    ...d,
    bannerImage: d.bannerImage || "",
    tutorName: req.user.name,
    tutorEmail: req.user.email,
    approvalStatus: "pending",
    isActive: true,
    reviews: [],
    createdAt: new Date(),
  };
  const result = await col.tuitions().insertOne(doc);
  res.status(201).json({ _id: result.insertedId, ...doc });
}));

router.put("/:id", verifyToken, verifyTutor, asyncHandler(async (req, res) => {
  const _id = toObjectId(req.params.id);
  if (!_id) return res.status(400).json({ message: "Invalid id" });
  const d = clean(req.body);
  const err = d.mode || d.monthlyFee || d.daysPerWeek ? validate({ mode: "Online", monthlyFee: 1, daysPerWeek: 1, ...d }) : null;
  if (err) return res.status(400).json({ message: err });

  // edited content goes back to moderation
  const r = await col.tuitions().updateOne(
    { _id, tutorEmail: req.user.email },
    { $set: { ...d, approvalStatus: "pending", updatedAt: new Date() } }
  );
  if (!r.matchedCount) return res.status(404).json({ message: "Tuition not found or not yours" });
  res.json({ message: "Tuition updated (sent for re-approval)" });
}));

router.patch("/:id/toggle", verifyToken, verifyTutor, asyncHandler(async (req, res) => {
  const _id = toObjectId(req.params.id);
  if (!_id) return res.status(400).json({ message: "Invalid id" });
  const t = await col.tuitions().findOne({ _id, tutorEmail: req.user.email });
  if (!t) return res.status(404).json({ message: "Tuition not found or not yours" });
  await col.tuitions().updateOne({ _id }, { $set: { isActive: !t.isActive } });
  res.json({ isActive: !t.isActive });
}));

router.delete("/:id", verifyToken, verifyTutor, asyncHandler(async (req, res) => {
  const _id = toObjectId(req.params.id);
  if (!_id) return res.status(400).json({ message: "Invalid id" });
  const r = await col.tuitions().deleteOne({ _id, tutorEmail: req.user.email });
  if (!r.deletedCount) return res.status(404).json({ message: "Tuition not found or not yours" });
  await col.applications().deleteMany({ tuitionId: req.params.id });
  res.json({ message: "Tuition deleted" });
}));

// ---------- STUDENT: review (Optional #5) ----------
router.post("/:id/reviews", verifyToken, verifyStudent, asyncHandler(async (req, res) => {
  const _id = toObjectId(req.params.id);
  if (!_id) return res.status(400).json({ message: "Invalid id" });
  const rating = Number(req.body.rating);
  if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ message: "Rating must be 1-5" });

  const accepted = await col.applications().findOne({
    tuitionId: req.params.id, studentEmail: req.user.email, status: "accepted",
  });
  if (!accepted) return res.status(403).json({ message: "Only accepted students can review" });

  await col.tuitions().updateOne({ _id }, { $pull: { reviews: { studentEmail: req.user.email } } });
  await col.tuitions().updateOne({ _id }, {
    $push: { reviews: { studentEmail: req.user.email, studentName: req.user.name, rating, feedback: req.body.feedback || "", createdAt: new Date() } },
  });
  res.json({ message: "Review submitted" });
}));

// ---------- PUBLIC: details (keep LAST so it doesn't swallow other routes) ----------
router.get("/:id", asyncHandler(async (req, res) => {
  const _id = toObjectId(req.params.id);
  if (!_id) return res.status(404).json({ message: "Tuition not found" });
  const tuition = await col.tuitions().findOne({ _id, ...publicFilter });
  if (!tuition) return res.status(404).json({ message: "Tuition not found" });
  const tutor = await col.users().findOne(
    { email: tuition.tutorEmail },
    { projection: { name: 1, image: 1, bio: 1, plan: 1, email: 1 } }
  );
  res.json({ ...tuition, tutor });
}));

export default router;