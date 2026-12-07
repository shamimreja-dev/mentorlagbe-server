import { Router } from "express";
import { col } from "../config/db.js";
import { verifyToken, verifyStudent, verifyTutor } from "../middleware/auth.js";
import { asyncHandler, toObjectId, missingFields } from "../utils/helpers.js";

const router = Router();

// Student applies (role-restricted + duplicate prevention)
router.post("/", verifyToken, verifyStudent, asyncHandler(async (req, res) => {
  const { tuitionId, studentPhone, preferredSchedule, studentNote } = req.body;
  const missing = missingFields(req.body, ["tuitionId", "studentPhone", "preferredSchedule"]);
  if (missing.length) return res.status(400).json({ message: `Missing: ${missing.join(", ")}` });

  const _id = toObjectId(tuitionId);
  if (!_id) return res.status(400).json({ message: "Invalid tuition id" });
  const tuition = await col.tuitions().findOne({ _id, approvalStatus: "approved", isActive: true });
  if (!tuition) return res.status(404).json({ message: "Tuition not available" });

  const dup = await col.applications().findOne({ tuitionId, studentEmail: req.user.email });
  if (dup) return res.status(409).json({ message: "You have already applied for this tuition" });

  const doc = {
    tuitionId,
    tuitionTitle: tuition.title,
    subject: tuition.subject,
    monthlyFee: tuition.monthlyFee,
    tutorEmail: tuition.tutorEmail,
    tutorName: tuition.tutorName,
    studentName: req.user.name,
    studentEmail: req.user.email,
    studentPhone,
    preferredSchedule,
    studentNote: studentNote || "",
    status: "pending",
    appliedAt: new Date(),
  };
  try {
    const r = await col.applications().insertOne(doc);
    res.status(201).json({ _id: r.insertedId, ...doc });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: "You have already applied for this tuition" });
    throw e;
  }
}));

// Student: my applications
router.get("/mine", verifyToken, verifyStudent, asyncHandler(async (req, res) => {
  res.json(await col.applications().find({ studentEmail: req.user.email }).sort({ appliedAt: -1 }).toArray());
}));

// Student: cancel only while pending
router.delete("/:id", verifyToken, verifyStudent, asyncHandler(async (req, res) => {
  const _id = toObjectId(req.params.id);
  if (!_id) return res.status(400).json({ message: "Invalid id" });
  const r = await col.applications().deleteOne({ _id, studentEmail: req.user.email, status: "pending" });
  if (!r.deletedCount) return res.status(400).json({ message: "Only your pending applications can be cancelled" });
  res.json({ message: "Application cancelled" });
}));

// Tutor: applicants for my tuitions
router.get("/tutor", verifyToken, verifyTutor, asyncHandler(async (req, res) => {
  res.json(await col.applications().find({ tutorEmail: req.user.email }).sort({ appliedAt: -1 }).toArray());
}));

router.patch("/:id/status", verifyToken, verifyTutor, asyncHandler(async (req, res) => {
  const _id = toObjectId(req.params.id);
  const { status } = req.body;
  if (!_id || !["accepted", "rejected"].includes(status))
    return res.status(400).json({ message: "Status must be accepted or rejected" });
  const r = await col.applications().updateOne({ _id, tutorEmail: req.user.email }, { $set: { status } });
  if (!r.matchedCount) return res.status(404).json({ message: "Application not found" });
  res.json({ message: `Application ${status}` });
}));

// Dashboard stats
router.get("/stats/student", verifyToken, verifyStudent, asyncHandler(async (req, res) => {
  const q = { studentEmail: req.user.email };
  const [total, accepted, pending] = await Promise.all([
    col.applications().countDocuments(q),
    col.applications().countDocuments({ ...q, status: "accepted" }),
    col.applications().countDocuments({ ...q, status: "pending" }),
  ]);
  res.json({ total, accepted, pending, plan: req.user.plan });
}));

router.get("/stats/tutor", verifyToken, verifyTutor, asyncHandler(async (req, res) => {
  const q = { tutorEmail: req.user.email };
  const [totalTuitions, activeApproved, totalApplicants] = await Promise.all([
    col.tuitions().countDocuments(q),
    col.tuitions().countDocuments({ ...q, approvalStatus: "approved", isActive: true }),
    col.applications().countDocuments(q),
  ]);
  res.json({ totalTuitions, activeApproved, totalApplicants, plan: req.user.plan });
}));

export default router;